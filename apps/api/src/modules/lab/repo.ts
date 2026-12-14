import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import {
  auditEvents,
  bloodUnits,
  labResultReviews,
  labResults,
  labTestOrders,
  policyVersions,
  releaseDecisions,
  resultApprovals,
  type User,
} from "../../core/db/schema/index.js";
import { LabError } from "./errors.js";
import type {
  LabResultInput,
  LabResultReviewInput,
  ReleaseApprovalInput,
  UnitDecisionInput,
} from "./schema.js";
 
import {patientSamples, offers, bloodRequests, institutions}from "../../core/db/schema/index.js";
const ABO_VALUES = ["A", "B", "AB", "O"];
const RH_VALUES = ["positive", "negative"];
const BLOOD_GROUP_TESTS = ["ABO/Rh", "ABO", "Rh"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAboValue(value: string): value is "A" | "B" | "AB" | "O" {
  return ABO_VALUES.some((allowed) => allowed === value);
}

function isRhValue(value: string): value is "positive" | "negative" {
  return RH_VALUES.some((allowed) => allowed === value);
}

function assertTypedBloodGroup(testCode: string, value: unknown): void {
  if (!BLOOD_GROUP_TESTS.includes(testCode)) {
    return;
  }
  if (!isRecord(value)) {
    throw new LabError("INVALID_RESULT");
  }
  if (
    (testCode !== "Rh" && !ABO_VALUES.includes(String(value.abo))) ||
    (testCode !== "ABO" && !RH_VALUES.includes(String(value.rh)))
  ) {
    throw new LabError("INVALID_RESULT");
  }
}

function audit(
  actor: User,
  requestId: string,
  action: string,
  entityType: string,
  entityId: string,
  meta?: Record<string, unknown>,
) {
  return {
    actorId: actor.id,
    actorRole: actor.role,
    institutionId: actor.institutionId,
    centerId: actor.centerId,
    action,
    entityType,
    entityId,
    outcome: "success" as const,
    requestId,
    meta,
  };
}

export async function recordLabResult(input: {
  actor: User;
  unitId: string;
  data: LabResultInput;
  requestId: string;
}) {
  if (!input.actor.centerId) {
    throw new LabError("CENTER_NOT_ASSIGNED");
  }
  if (
    input.data.resultStatus !== "negative" &&
    input.data.resultStatus !== "determined" &&
    !input.data.reason
  ) {
    throw new LabError("INVALID_RESULT");
  }

  return db.transaction(async (tx) => {
    const [unit] = await tx
      .select({
        id: bloodUnits.id,
        status: bloodUnits.status,
        version: bloodUnits.version,
      })
      .from(bloodUnits)
      .where(
        and(
          eq(bloodUnits.id, input.unitId),
          eq(bloodUnits.centerId, input.actor.centerId!),
        ),
      )
      .for("update")
      .limit(1);
    if (!unit) {
      throw new LabError("UNIT_NOT_FOUND");
    }
    if (unit.status !== "quarantined" && unit.status !== "blocked") {
      throw new LabError("UNIT_STATE_CONFLICT");
    }

    const [order] = await tx
      .select()
      .from(labTestOrders)
      .where(
        and(
          eq(labTestOrders.id, input.data.orderId),
          eq(labTestOrders.unitId, unit.id),
        ),
      )
      .for("update")
      .limit(1);
    if (!order) {
      throw new LabError("ORDER_NOT_FOUND");
    }

    assertTypedBloodGroup(order.testCode, input.data.value);
    if (
      BLOOD_GROUP_TESTS.includes(order.testCode) &&
      input.data.resultStatus !== "determined"
    ) {
      throw new LabError("INVALID_RESULT");
    }
    if (
      !BLOOD_GROUP_TESTS.includes(order.testCode) &&
      input.data.resultStatus === "determined"
    ) {
      throw new LabError("INVALID_RESULT");
    }

    const resultHistory = await tx
      .select()
      .from(labResults)
      .where(eq(labResults.orderId, order.id))
      .orderBy(desc(labResults.retestRound), desc(labResults.performedAt))
      .for("update");
    const previous = resultHistory[0];
    if (previous) {
      const [authorization] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(releaseDecisions)
        .where(
          and(
            eq(releaseDecisions.unitId, unit.id),
            eq(releaseDecisions.decision, "retest_authorized"),
          ),
        );
      if (!authorization || authorization.count <= previous.retestRound) {
        throw new LabError("RETEST_NOT_AUTHORIZED");
      }
      if (!input.data.reason) {
        throw new LabError("RETEST_REASON_REQUIRED");
      }
    }

    const [result] = await tx
      .insert(labResults)
      .values({
        orderId: order.id,
        resultStatus: input.data.resultStatus,
        value: input.data.value,
        performedBy: input.actor.id,
        performedAt: new Date(),
        supersedesId: previous?.id,
        retestRound: previous ? previous.retestRound + 1 : 0,
        reason: input.data.reason,
      })
      .returning();
    if (!result) {
      throw new Error("Failed to record lab result");
    }

    if (
      unit.status === "quarantined" &&
      input.data.resultStatus !== "negative" &&
      input.data.resultStatus !== "determined"
    ) {
      await tx.execute(sql`
        SELECT public.transition_unit(
          ${unit.id}::uuid,
          'blocked'::public.unit_status,
          ${input.actor.id}::uuid,
          'non_negative_result'::text,
          ${unit.version}::integer
        )
      `);
    }

    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "lab_result_create", "lab_result", result.id, {
        orderId: order.id,
        resultStatus: result.resultStatus,
        retestRound: result.retestRound,
      }),
    );
    return result;
  });
}

export async function reviewLabResult(input: {
  actor: User;
  resultId: string;
  data: LabResultReviewInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new LabError("CENTER_NOT_ASSIGNED");
  }

  return db.transaction(async (tx) => {
    const [result] = await tx
      .select({
        id: labResults.id,
        performedBy: labResults.performedBy,
        value: labResults.value,
        testCode: labTestOrders.testCode,
        unitId: bloodUnits.id,
      })
      .from(labResults)
      .innerJoin(labTestOrders, eq(labTestOrders.id, labResults.orderId))
      .innerJoin(bloodUnits, eq(bloodUnits.id, labTestOrders.unitId))
      .where(
        and(
          eq(labResults.id, input.resultId),
          eq(bloodUnits.centerId, centerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!result) {
      throw new LabError("RESULT_NOT_FOUND");
    }
    if (result.performedBy === input.actor.id) {
      throw new LabError("REVIEWER_CANNOT_BE_PERFORMER");
    }

    const [existingReview] = await tx
      .select({ id: labResultReviews.id })
      .from(labResultReviews)
      .where(eq(labResultReviews.resultId, result.id))
      .limit(1);
    if (existingReview) {
      throw new LabError("RESULT_ALREADY_REVIEWED");
    }

    const [review] = await tx
      .insert(labResultReviews)
      .values({
        resultId: result.id,
        reviewerId: input.actor.id,
        decision: input.data.decision,
        note: input.data.note,
      })
      .returning();
    if (!review) {
      throw new Error("Failed to review lab result");
    }
    if (
      input.data.decision === "confirmed" &&
      BLOOD_GROUP_TESTS.includes(result.testCode)
    ) {
      if (!isRecord(result.value)) {
        throw new LabError("INVALID_RESULT");
      }
      const values: { abo?: "A" | "B" | "AB" | "O"; rh?: "positive" | "negative" } = {};
      if (result.testCode !== "Rh") {
        const abo = String(result.value.abo);
        if (!isAboValue(abo)) {
          throw new LabError("INVALID_RESULT");
        }
        values.abo = abo;
      }
      if (result.testCode !== "ABO") {
        const rh = String(result.value.rh);
        if (!isRhValue(rh)) {
          throw new LabError("INVALID_RESULT");
        }
        values.rh = rh;
      }
      await tx
        .update(bloodUnits)
        .set(values)
        .where(eq(bloodUnits.id, result.unitId));
    }
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "lab_result_review", "lab_result", result.id, {
        decision: input.data.decision,
      }),
    );
    return review;
  });
}

async function getCurrentResultsHash(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  unitId: string,
): Promise<string> {
  const [row] = await tx
    .select({
      resultsHash: sql<string>`(
        SELECT md5(COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'orderId', current_result.order_id,
              'resultId', current_result.result_id,
              'status', current_result.result_status,
              'value', current_result.value
            )
            ORDER BY current_result.order_id
          )::text,
          '[]'
        ))
        FROM (
          SELECT DISTINCT ON (result.order_id)
            result.order_id,
            result.id AS result_id,
            result.result_status,
            result.value
          FROM public.lab_results result
          JOIN public.lab_test_orders order_row ON order_row.id = result.order_id
          WHERE order_row.unit_id = ${unitId}::uuid
            AND NOT EXISTS (
              SELECT 1 FROM public.lab_results newer
              WHERE newer.supersedes_id = result.id
            )
          ORDER BY result.order_id, result.retest_round DESC,
            result.performed_at DESC, result.id DESC
        ) current_result
      )`,
    })
    .from(bloodUnits)
    .where(eq(bloodUnits.id, unitId))
    .limit(1);
  if (!row?.resultsHash) {
    throw new Error("Failed to compute current lab result hash");
  }
  return row.resultsHash;
}

async function getReleaseGate(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  unitId: string,
) {
  const [gate] = await tx
    .select({
      ok: sql<boolean>`(
        SELECT result.ok
        FROM public.unit_release_ready(${unitId}::uuid) result
      )`,
      failures: sql<string[]>`(
        SELECT result.failures
        FROM public.unit_release_ready(${unitId}::uuid) result
      )`,
    })
    .from(bloodUnits)
    .where(eq(bloodUnits.id, unitId))
    .limit(1);
  return gate;
}

export async function approveAndReleaseUnit(input: {
  actor: User;
  unitId: string;
  data: ReleaseApprovalInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new LabError("CENTER_NOT_ASSIGNED");
  }

  return db.transaction(async (tx) => {
    const [unit] = await tx
      .select({
        id: bloodUnits.id,
        status: bloodUnits.status,
        version: bloodUnits.version,
      })
      .from(bloodUnits)
      .where(
        and(
          eq(bloodUnits.id, input.unitId),
          eq(bloodUnits.centerId, centerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!unit) {
      throw new LabError("UNIT_NOT_FOUND");
    }
    if (unit.status !== "quarantined") {
      throw new LabError("UNIT_STATE_CONFLICT");
    }

    const [policy] = await tx
      .select({ id: policyVersions.id })
      .from(policyVersions)
      .where(eq(policyVersions.status, "active"))
      .orderBy(desc(policyVersions.versionNo))
      .limit(1);
    if (!policy) {
      throw new LabError("ACTIVE_POLICY_NOT_FOUND");
    }

    const resultsHash = await getCurrentResultsHash(tx, unit.id);
    await tx.insert(resultApprovals).values({
      unitId: unit.id,
      approvedBy: input.actor.id,
      resultsHash,
    });
    await tx.insert(releaseDecisions).values({
      unitId: unit.id,
      decision: "release",
      decidedBy: input.actor.id,
      reasonCode: input.data.reasonCode,
      policyVersionId: policy.id,
    });

    const gate = await getReleaseGate(tx, unit.id);
    if (!gate?.ok) {
      throw new LabError("RELEASE_GATE_FAILED", gate?.failures ?? []);
    }

    await tx.execute(sql`
      SELECT public.transition_unit(
        ${unit.id}::uuid,
        'released'::public.unit_status,
        ${input.actor.id}::uuid,
        ${input.data.reasonCode ?? "release_approved"}::text,
        ${unit.version}::integer
      )
    `);
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "unit_release", "blood_unit", unit.id, {
        resultsHash,
        policyVersionId: policy.id,
      }),
    );
    return { id: unit.id, status: "released" as const };
  });
}

export async function decideUnit(input: {
  actor: User;
  unitId: string;
  data: UnitDecisionInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new LabError("CENTER_NOT_ASSIGNED");
  }

  return db.transaction(async (tx) => {
    const [unit] = await tx
      .select({
        id: bloodUnits.id,
        status: bloodUnits.status,
        version: bloodUnits.version,
      })
      .from(bloodUnits)
      .where(
        and(
          eq(bloodUnits.id, input.unitId),
          eq(bloodUnits.centerId, centerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!unit) {
      throw new LabError("UNIT_NOT_FOUND");
    }

    const toStatus = {
      block: "blocked",
      discard: "discarded",
      retest_authorized: "quarantined",
    } as const;
    const allowed =
      (input.data.decision === "block" && unit.status === "released") ||
      (input.data.decision !== "block" && unit.status === "blocked");
    if (!allowed) {
      throw new LabError("DECISION_STATE_CONFLICT");
    }

    const [policy] = await tx
      .select({ id: policyVersions.id })
      .from(policyVersions)
      .where(eq(policyVersions.status, "active"))
      .orderBy(desc(policyVersions.versionNo))
      .limit(1);
    if (!policy) {
      throw new LabError("ACTIVE_POLICY_NOT_FOUND");
    }
    await tx.insert(releaseDecisions).values({
      unitId: unit.id,
      decision: input.data.decision,
      decidedBy: input.actor.id,
      reasonCode: input.data.reasonCode,
      policyVersionId: policy.id,
    });
    await tx.execute(sql`
      SELECT public.transition_unit(
        ${unit.id}::uuid,
        ${toStatus[input.data.decision]}::public.unit_status,
        ${input.actor.id}::uuid,
        ${input.data.reasonCode}::text,
        ${unit.version}::integer
      )
    `);
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "unit_decision", "blood_unit", unit.id, {
        decision: input.data.decision,
        reasonCode: input.data.reasonCode,
      }),
    );
    return { id: unit.id, status: toStatus[input.data.decision] };
  });
}

export async function listLabUnits(centerId: string) {
  return db
    .select({
      unit: bloodUnits,
      order: labTestOrders,
      result: labResults,
      review: labResultReviews,
    })
    .from(bloodUnits)
    .innerJoin(labTestOrders, eq(labTestOrders.unitId, bloodUnits.id))
    .leftJoin(labResults, eq(labResults.orderId, labTestOrders.id))
    .leftJoin(labResultReviews, eq(labResultReviews.resultId, labResults.id))
    .where(
      and(
        eq(bloodUnits.centerId, centerId),
        inArray(bloodUnits.status, ["quarantined", "blocked"]),
      ),
    )
    .orderBy(bloodUnits.expiryAt, bloodUnits.unitNumber);
}

export async function listTypingUnits(centerId: string) {
  return db
    .select({
      unit: bloodUnits,
      order: labTestOrders,
      result: labResults,
      review: labResultReviews,
    })
    .from(bloodUnits)
    .innerJoin(labTestOrders, eq(labTestOrders.unitId, bloodUnits.id))
    .leftJoin(labResults, eq(labResults.orderId, labTestOrders.id))
    .leftJoin(labResultReviews, eq(labResultReviews.resultId, labResults.id))
    .where(
      and(
        eq(bloodUnits.centerId, centerId),
        inArray(labTestOrders.testCode, BLOOD_GROUP_TESTS),
        inArray(bloodUnits.status, ["quarantined", "blocked"]),
      ),
    )
    .orderBy(bloodUnits.expiryAt, bloodUnits.unitNumber);
}

export async function listReleaseQueue(centerId: string, stage: "release" | "decision") {
  const rows = await db
    .select({ unit: bloodUnits, order: labTestOrders, result: labResults, review: labResultReviews })
    .from(bloodUnits)
    .innerJoin(labTestOrders, eq(labTestOrders.unitId, bloodUnits.id))
    .leftJoin(labResults, eq(labResults.orderId, labTestOrders.id))
    .leftJoin(labResultReviews, eq(labResultReviews.resultId, labResults.id))
    .where(and(
      eq(bloodUnits.centerId, centerId),
      inArray(bloodUnits.status, stage === "release" ? ["quarantined"] : ["blocked", "returned", "recalled"]),
    ))
    .orderBy(bloodUnits.expiryAt, labResults.retestRound);

  const units = new Map<string, { unit: typeof bloodUnits.$inferSelect; tests: Map<string, object & { reviewed: boolean }> }>();
  for (const { unit, order, result, review } of rows) {
    const u = units.get(unit.id) ?? { unit, tests: new Map() };
    units.set(unit.id, u);
    // الترتيب بـ retestRound فآخر نتيجة هي اللي بتفضل
    u.tests.set(order.id, {
      testCode: order.testCode,
      resultStatus: result?.resultStatus ?? null,
      value: result?.value ? Object.values(result.value as object).join(" ") : null,
      reviewed: review?.decision === "confirmed",
    });
  }

  return [...units.values()]
    .map(({ unit, tests }) => ({
      id: unit.id,
      unitNumber: unit.unitNumber,
      component: unit.component,
      bloodGroup: unit.abo && unit.rh ? `${unit.abo}${unit.rh === "positive" ? "+" : "-"}` : null,
      status: unit.status[0]!.toUpperCase() + unit.status.slice(1),
      expiryAt: unit.expiryAt,
      results: [...tests.values()],
    }))
    .filter((u) => stage === "decision" || u.results.every((r) => r.reviewed));
}

export async function listPatientSamples(centerId: string) {
  const rows = await db
    .select({ s: patientSamples, requestId: offers.requestId, institutionName: institutions.name })
    .from(patientSamples)
    .innerJoin(offers, eq(offers.id, patientSamples.offerId))
    .innerJoin(bloodRequests, eq(bloodRequests.id, offers.requestId))
    .innerJoin(institutions, eq(institutions.id, bloodRequests.institutionId))
    .where(and(
      eq(offers.centerId, centerId),
      eq(offers.status, "approved"),
      inArray(patientSamples.status, ["accepted", "typing_pending_review"]),
    ));

  return rows.map(({ s, requestId, institutionName }) => ({
    id: s.id,
    offerId: s.offerId,
    requestReference: requestId,
    institutionName,
    receivedAt: s.receivedAt,
    status: s.status === "accepted" ? "accepted" : "typed",
    typedAbo: s.typedAbo,
    typedRh: s.typedRh && (s.typedRh === "positive" ? "+" : "-"),
    typingId: s.id,
    typedById: s.typedBy,
  }));
}