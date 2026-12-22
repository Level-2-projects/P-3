import crypto from "node:crypto";
import { asc , and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import {
  assessments,
  auditEvents,
  bloodCenters,
  bloodUnits,
  consents,
  donations,
  donorRegistry,
  donors,
  labTestOrders,
  policyParameters,
  policyVersions,
  unitEvents,
  users,
  visits,
  type User,
} from "../../core/db/schema/index.js";
import { DonorError } from "./errors.js";
import type {
  AssessmentInput,
  CreateDonationInput,
  CreateDonorInput,
  DonorDecisionInput,
  UpdateDonorInput,
} from "./schema.js";

type DonorProtectedData = {
  fullNameEnc?: string;
  nationalIdEnc?: string;
  nationalIdIdx?: string;
  phoneEnc?: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function getAge(birthDate: string, now: Date): number {
  const birth = new Date(`${birthDate}T00:00:00.000Z`);
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  if (
    now.getUTCMonth() < birth.getUTCMonth() ||
    (now.getUTCMonth() === birth.getUTCMonth() &&
      now.getUTCDate() < birth.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

async function getActivePolicy(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
) {
  const [version] = await executor
    .select({ id: policyVersions.id })
    .from(policyVersions)
    .where(eq(policyVersions.status, "active"))
    .orderBy(desc(policyVersions.versionNo))
    .limit(1);
  if (!version) {
    throw new DonorError("ACTIVE_POLICY_NOT_FOUND");
  }

  const parameters = await executor
    .select()
    .from(policyParameters)
    .where(eq(policyParameters.policyVersionId, version.id));
  return { version, parameters };
}

function evaluateRules(
  input: AssessmentInput,
  donor: { birthDate: string | null; sex: string | null },
  parameters: Array<{
    code: string;
    appliesTo: string;
    value: unknown;
    verificationStatus: string;
  }>,
  now: Date,
) {
  const ruleResults: Array<{
    code: string;
    status: "passed" | "failed" | "not_evaluated";
  }> = [];
  const verified = parameters.filter(
    (parameter) => parameter.verificationStatus === "verified",
  );

  for (const parameter of verified) {
    if (
      parameter.appliesTo &&
      parameter.appliesTo !== (donor.sex ?? "")
    ) {
      continue;
    }

    let value: number | undefined;
    let observed: number | undefined;
    let comparison: "min" | "max" | undefined;

    if (parameter.code === "donor.age.min" && donor.birthDate) {
      value = typeof parameter.value === "number" ? parameter.value : undefined;
      observed = getAge(donor.birthDate, now);
      comparison = "min";
    } else if (parameter.code === "donor.age.max" && donor.birthDate) {
      value = typeof parameter.value === "number" ? parameter.value : undefined;
      observed = getAge(donor.birthDate, now);
      comparison = "max";
    } else if (parameter.code === "donor.weight.min_kg") {
      value = typeof parameter.value === "number" ? parameter.value : undefined;
      observed = input.weightKg;
      comparison = "min";
    } else if (parameter.code === "donor.hb.min") {
      value = typeof parameter.value === "number" ? parameter.value : undefined;
      observed = input.hbGdl;
      comparison = "min";
    } else if (parameter.code === "donor.hb.max") {
      value = typeof parameter.value === "number" ? parameter.value : undefined;
      observed = input.hbGdl;
      comparison = "max";
    } else if (parameter.code === "donor.temp.max_c") {
      value = typeof parameter.value === "number" ? parameter.value : undefined;
      observed = input.temperatureC;
      comparison = "max";
    }

    if (comparison && value !== undefined && observed !== undefined) {
      ruleResults.push({
        code: parameter.code,
        status:
          comparison === "min"
            ? observed >= value
              ? "passed"
              : "failed"
            : observed <= value
              ? "passed"
              : "failed",
      });
      continue;
    }

    if (
      parameter.code === "donor.pulse" &&
      isRecord(parameter.value) &&
      typeof parameter.value.min === "number" &&
      typeof parameter.value.max === "number" &&
      input.pulse !== undefined
    ) {
      ruleResults.push({
        code: parameter.code,
        status:
          input.pulse >= parameter.value.min && input.pulse <= parameter.value.max
            ? "passed"
            : "failed",
      });
      continue;
    }

    if (parameter.code === "donor.bp" && isRecord(parameter.value)) {
      const systolic = parameter.value.systolic;
      const diastolic = parameter.value.diastolic;
      if (
        isRecord(systolic) &&
        isRecord(diastolic) &&
        typeof systolic.min === "number" &&
        typeof systolic.max === "number" &&
        typeof diastolic.min === "number" &&
        typeof diastolic.max === "number" &&
        input.systolic !== undefined &&
        input.diastolic !== undefined
      ) {
        ruleResults.push({
          code: parameter.code,
          status:
            input.systolic >= systolic.min &&
              input.systolic <= systolic.max &&
              input.diastolic >= diastolic.min &&
              input.diastolic <= diastolic.max
              ? "passed"
              : "failed",
        });
        continue;
      }
    }

    ruleResults.push({ code: parameter.code, status: "not_evaluated" });
  }

  return ruleResults;
}

async function assertCollectionCenter(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  centerId: string,
  now: Date,
): Promise<void> {
  const nowIso = now.toISOString();

  const [center] = await executor
    .select({ id: bloodCenters.id })
    .from(bloodCenters)
    .where(
      and(
        eq(bloodCenters.id, centerId),
        eq(bloodCenters.type, "collection"),
        eq(bloodCenters.status, "active"),
        sql`EXISTS (
          SELECT 1 FROM center_licenses
          WHERE center_licenses.center_id = ${bloodCenters.id}
            AND center_licenses.activity = 'collect'
            AND center_licenses.valid_from <= ${nowIso}
            AND center_licenses.valid_to >= ${nowIso}
        )`,
      ),
    )
    .limit(1);
  if (!center) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }
}

function audit(
  actor: User,
  requestId: string,
  action: string,
  entityType: string,
  entityId: string | null,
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

export async function lookupDonor(input: {
  actor: User;
  nationalIdIdx: string;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }

  return db.transaction(async (tx) => {
    const [donor] = await tx
      .select()
      .from(donors)
      .where(
        and(
          eq(donors.centerId, centerId),
          eq(donors.nationalIdIdx, input.nationalIdIdx),
        ),
      )
      .limit(1);
    const [registry] = await tx
      .select({
        fitness: donorRegistry.fitness,
        deferredUntil: donorRegistry.deferredUntil,
        lastDonationAt: donorRegistry.lastDonationAt,
      })
      .from(donorRegistry)
      .where(eq(donorRegistry.idIdx, input.nationalIdIdx))
      .limit(1);

    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "donor_lookup", "donor", donor?.id ?? null, {
        found: Boolean(donor),
        registryFound: Boolean(registry),
      }),
    );

    return { donor: donor ?? null, registry: registry ?? null };
  });
}

export async function createDonor(input: {
  actor: User;
  data: CreateDonorInput;
  protectedData: DonorProtectedData;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }

  return db.transaction(async (tx) => {
    await assertCollectionCenter(tx, centerId, new Date());
    const [donor] = await tx
      .insert(donors)
      .values({
        centerId,
        nationalIdEnc: input.protectedData.nationalIdEnc!,
        nationalIdIdx: input.protectedData.nationalIdIdx!,
        fullNameEnc: input.protectedData.fullNameEnc!,
        phoneEnc: input.protectedData.phoneEnc ?? null,
        birthDate: input.data.birthDate,
        sex: input.data.sex,
        addressGovernorate: input.data.addressGovernorate,
      })
      .onConflictDoNothing()
      .returning();

    if (!donor) {
      throw new DonorError("DUPLICATE_DONOR");
    }
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "donor_create", "donor", donor.id),
    );
    return donor;
  });
}

export async function updateDonor(input: {
  actor: User;
  donorId: string;
  data: UpdateDonorInput;
  protectedData: DonorProtectedData;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }

  return db.transaction(async (tx) => {
    const values: Partial<typeof donors.$inferInsert> = {
      ...input.data,
      ...input.protectedData,
    };
    const [donor] = await tx
      .update(donors)
      .set(values)
      .where(and(eq(donors.id, input.donorId), eq(donors.centerId, centerId)))
      .returning();
    if (!donor) {
      throw new DonorError("DONOR_NOT_FOUND");
    }
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "donor_update", "donor", donor.id),
    );
    return donor;
  });
}

export async function createVisit(input: {
  actor: User;
  donorId: string;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }

  return db.transaction(async (tx) => {
    const now = new Date();
    await assertCollectionCenter(tx, centerId, now);
    const [donor] = await tx
      .select()
      .from(donors)
      .where(and(eq(donors.id, input.donorId), eq(donors.centerId, centerId)))
      .limit(1);
    if (!donor) {
      throw new DonorError("DONOR_NOT_FOUND");
    }

    const [registry] = await tx
      .select({
        fitness: donorRegistry.fitness,
        deferredUntil: donorRegistry.deferredUntil,
      })
      .from(donorRegistry)
      .where(eq(donorRegistry.idIdx, donor.nationalIdIdx))
      .limit(1);
    const isDeferred =
      registry?.fitness === "deferred_perm" ||
      (registry?.fitness === "deferred_temp" &&
        registry.deferredUntil !== null &&
        registry.deferredUntil > now);
    const [visit] = await tx
      .insert(visits)
      .values({
        donorId: donor.id,
        centerId,
        status: isDeferred ? "deferred" : "registered",
      })
      .returning();
    if (!visit) {
      throw new Error("Failed to create donor visit");
    }

    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "visit_create", "visit", visit.id, {
        registryFound: Boolean(registry),
        deferred: isDeferred,
      }),
    );
    return {
      visit,
      registry: registry
        ? { fitness: registry.fitness, deferredUntil: registry.deferredUntil }
        : null,
    };
  });
}

export async function recordConsent(input: {
  actor: User;
  visitId: string;
  type: "donation" | "testing_notification";
  formVersion: string;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }

  return db.transaction(async (tx) => {
    const [visit] = await tx
      .select()
      .from(visits)
      .where(and(eq(visits.id, input.visitId), eq(visits.centerId, centerId)))
      .for("update")
      .limit(1);
    if (!visit) {
      throw new DonorError("VISIT_NOT_FOUND");
    }
    if (visit.status !== "registered" && visit.status !== "consented") {
      throw new DonorError("VISIT_STATE_CONFLICT");
    }

    const [consent] = await tx
      .insert(consents)
      .values({
        visitId: visit.id,
        type: input.type,
        formVersion: input.formVersion,
        recordedBy: input.actor.id,
      })
      .onConflictDoNothing()
      .returning();
    if (!consent) {
      throw new DonorError("CONSENT_ALREADY_RECORDED");
    }

    const recordedConsents = await tx
      .select({ type: consents.type })
      .from(consents)
      .where(eq(consents.visitId, visit.id));
    const nextStatus =
      recordedConsents.length === 2 ? "consented" : "registered";
    await tx
      .update(visits)
      .set({ status: nextStatus })
      .where(eq(visits.id, visit.id));
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "consent_record", "consent", consent.id, {
        type: input.type,
        formVersion: input.formVersion,
      }),
    );
    return consent;
  });
}

export async function recordAssessment(input: {
  actor: User;
  visitId: string;
  data: AssessmentInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }

  return db.transaction(async (tx) => {
    const [visit] = await tx
      .select({
        id: visits.id,
        status: visits.status,
        birthDate: donors.birthDate,
        sex: donors.sex,
      })
      .from(visits)
      .innerJoin(donors, eq(donors.id, visits.donorId))
      .where(and(eq(visits.id, input.visitId), eq(visits.centerId, centerId)))
      .for("update")
      .limit(1);
    if (!visit) {
      throw new DonorError("VISIT_NOT_FOUND");
    }
    if (visit.status !== "consented") {
      throw new DonorError("VISIT_STATE_CONFLICT");
    }

    const [existing] = await tx
      .select({ id: assessments.id })
      .from(assessments)
      .where(eq(assessments.visitId, visit.id))
      .limit(1);
    if (existing) {
      throw new DonorError("ASSESSMENT_ALREADY_RECORDED");
    }

    const { version, parameters } = await getActivePolicy(tx);
    const ruleResults = evaluateRules(
      input.data,
      { birthDate: visit.birthDate, sex: visit.sex },
      parameters,
      new Date(),
    );
    const [assessment] = await tx
      .insert(assessments)
      .values({
        visitId: visit.id,
        questionnaireVersion: input.data.questionnaireVersion,
        answers: input.data.answers,
        systolic: input.data.systolic?.toString(),
        diastolic: input.data.diastolic?.toString(),
        pulse: input.data.pulse?.toString(),
        temperatureC: input.data.temperatureC?.toString(),
        weightKg: input.data.weightKg?.toString(),
        hbGDl: input.data.hbGdl?.toString(),
        glucoseMgDl: input.data.glucoseMgDl?.toString(),
        glucoseContext: input.data.glucoseContext,
        ruleResults,
        policyVersionId: version.id,
      })
      .returning();
    if (!assessment) {
      throw new Error("Failed to record donor assessment");
    }

    await tx
      .update(visits)
      .set({ status: "screening" })
      .where(eq(visits.id, visit.id));
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "assessment_record", "assessment", assessment.id, {
        ruleResults,
      }),
    );
    return assessment;
  });
}

export async function decideVisit(input: {
  actor: User;
  visitId: string;
  data: DonorDecisionInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }
  if (
    input.data.decision === "deferred" &&
    !input.data.medicalReasonCode
  ) {
    throw new DonorError("INVALID_DECISION");
  }
  const deferredUntil = input.data.deferredUntil
    ? new Date(input.data.deferredUntil)
    : null;
  if (
    deferredUntil &&
    (input.data.decision !== "deferred" || deferredUntil <= new Date())
  ) {
    throw new DonorError("INVALID_DECISION");
  }

  return db.transaction(async (tx) => {
    const [visit] = await tx
      .select({
        id: visits.id,
        status: visits.status,
        donorId: donors.id,
        nationalIdIdx: donors.nationalIdIdx,
        fullNameEnc: donors.fullNameEnc,
      })
      .from(visits)
      .innerJoin(donors, eq(donors.id, visits.donorId))
      .where(and(eq(visits.id, input.visitId), eq(visits.centerId, centerId)))
      .for("update")
      .limit(1);
    if (!visit) {
      throw new DonorError("VISIT_NOT_FOUND");
    }
    if (visit.status !== "screening") {
      throw new DonorError("VISIT_STATE_CONFLICT");
    }

    const [assessment] = await tx
      .select()
      .from(assessments)
      .where(eq(assessments.visitId, visit.id))
      .for("update")
      .limit(1);
    if (!assessment) {
      throw new DonorError("VISIT_STATE_CONFLICT");
    }
    const failedRules =
      Array.isArray(assessment.ruleResults) &&
      assessment.ruleResults.some(
        (rule) => isRecord(rule) && rule.status === "failed",
      );
    if (
      input.data.decision === "accepted" &&
      failedRules &&
      !input.data.medicalReasonCode
    ) {
      throw new DonorError("INVALID_DECISION");
    }

    const [updatedAssessment] = await tx
      .update(assessments)
      .set({
        decision: input.data.decision,
        decidedBy: input.actor.id,
        medicalReasonCode: input.data.medicalReasonCode,
        deferredUntil:
          input.data.decision === "deferred" ? deferredUntil : null,
      })
      .where(eq(assessments.id, assessment.id))
      .returning();
    const nextVisitStatus =
      input.data.decision === "accepted" ? "accepted" : "deferred";
    await tx
      .update(visits)
      .set({ status: nextVisitStatus })
      .where(eq(visits.id, visit.id));

    if (input.data.decision === "deferred") {
      await tx
        .insert(donorRegistry)
        .values({
          idIdx: visit.nationalIdIdx,
          fullNameEnc: visit.fullNameEnc,
          fitness: deferredUntil ? "deferred_temp" : "deferred_perm",
          deferredUntil,
          lastCenterId: centerId,
        })
        .onConflictDoUpdate({
          target: donorRegistry.idIdx,
          set: {
            fullNameEnc: visit.fullNameEnc,
            fitness: deferredUntil ? "deferred_temp" : "deferred_perm",
            deferredUntil,
            lastCenterId: centerId,
          },
        });
    }

    await tx.insert(auditEvents).values(
      audit(
        input.actor,
        input.requestId,
        "assessment_decision",
        "assessment",
        assessment.id,
        {
          decision: input.data.decision,
          medicalReasonCode: input.data.medicalReasonCode,
          deferredUntil,
        },
      ),
    );
    return updatedAssessment;
  });
}

export async function recordDonation(input: {
  actor: User;
  data: CreateDonationInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new DonorError("CENTER_NOT_ELIGIBLE");
  }

  return db.transaction(async (tx) => {
    const now = new Date();
    await assertCollectionCenter(tx, centerId, now);
    if (new Date(input.data.expiryAt) <= now) {
      throw new DonorError("INVALID_DONATION_DATA");
    }

    const [visit] = await tx
      .select({
        id: visits.id,
        donorId: donors.id,
        donorCardNo: donors.donorCardNo,
        nationalIdIdx: donors.nationalIdIdx,
        fullNameEnc: donors.fullNameEnc,
        sex: donors.sex,
        status: visits.status,
      })
      .from(visits)
      .innerJoin(donors, eq(donors.id, visits.donorId))
      .where(and(eq(visits.id, input.data.visitId), eq(visits.centerId, centerId)))
      .for("update")
      .limit(1);
    if (!visit) {
      throw new DonorError("VISIT_NOT_FOUND");
    }
    if (visit.status !== "accepted") {
      throw new DonorError("VISIT_STATE_CONFLICT");
    }

    const [consentCount] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(consents)
      .where(eq(consents.visitId, visit.id));
    if (consentCount?.count !== 2) {
      throw new DonorError("VISIT_STATE_CONFLICT");
    }

    const [assessment] = await tx
      .select({ decision: assessments.decision })
      .from(assessments)
      .where(eq(assessments.visitId, visit.id))
      .limit(1);
    if (assessment?.decision !== "accepted") {
      throw new DonorError("VISIT_STATE_CONFLICT");
    }

    const [physician] = await tx
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.data.responsiblePhysicianId),
          eq(users.centerId, centerId),
          eq(users.role, "center_physician"),
          eq(users.status, "active"),
        ),
      )
      .limit(1);
    if (!physician) {
      throw new DonorError("PHYSICIAN_NOT_ASSIGNED");
    }

    const policy = await getActivePolicy(tx);
    const requiredTests = policy.parameters.find(
      (parameter) => parameter.code === "lab.required_tests",
    );
    if (
      !requiredTests ||
      requiredTests.verificationStatus !== "verified" ||
      !isStringArray(requiredTests.value) ||
      requiredTests.value.length === 0
    ) {
      throw new DonorError("REQUIRED_TEST_POLICY_NOT_CONFIGURED");
    }
    const shelfLife = policy.parameters.find(
      (parameter) =>
        parameter.code === "unit.shelf_life.days" &&
        parameter.verificationStatus === "verified" &&
        (parameter.appliesTo === "whole_blood" ||
          parameter.appliesTo ===
          `whole_blood:${input.data.anticoagulantSolution ?? ""}`),
    );
    if (typeof shelfLife?.value !== "number" || shelfLife.value < 1) {
      throw new DonorError("SHELF_LIFE_POLICY_NOT_CONFIGURED");
    }
    const expiryAt = new Date(input.data.expiryAt);
    const maxExpiryAt = new Date(
      now.getTime() + shelfLife.value * 24 * 60 * 60 * 1000,
    );
    if (expiryAt <= now || expiryAt > maxExpiryAt) {
      throw new DonorError("INVALID_DONATION_DATA");
    }

    await tx
      .insert(donorRegistry)
      .values({
        idIdx: visit.nationalIdIdx,
        fullNameEnc: visit.fullNameEnc,
        fitness: "fit",
        lastCenterId: centerId,
      })
      .onConflictDoNothing();
    const [registry] = await tx
      .select()
      .from(donorRegistry)
      .where(eq(donorRegistry.idIdx, visit.nationalIdIdx))
      .for("update")
      .limit(1);
    if (!registry) {
      throw new Error("Donor registry row disappeared during collection");
    }

    if (
      registry.fitness === "deferred_perm" ||
      (registry.fitness === "deferred_temp" &&
        registry.deferredUntil !== null &&
        registry.deferredUntil > now)
    ) {
      throw new DonorError("DONOR_DEFERRED");
    }

    const intervalRule = policy.parameters.find(
      (parameter) =>
        parameter.code === "donor.interval.days" &&
        parameter.appliesTo === (visit.sex ?? ""),
    );
    if (
      intervalRule?.verificationStatus === "verified" &&
      typeof intervalRule.value === "number" &&
      registry.lastDonationAt &&
      registry.lastDonationAt.getTime() +
      intervalRule.value * 24 * 60 * 60 * 1000 >
      now.getTime()
    ) {
      throw new DonorError("DONOR_INTERVAL_NOT_MET");
    }

    const donorCardNo =
      visit.donorCardNo ?? `DC-${crypto.randomUUID().toUpperCase()}`;
    if (visit.donorCardNo === null) {
      await tx
        .update(donors)
        .set({ donorCardNo })
        .where(eq(donors.id, visit.donorId));
    }

    const [donation] = await tx
      .insert(donations)
      .values({
        visitId: visit.id,
        collectedAt: now,
        collectedBy: input.actor.id,
        responsiblePhysicianId: physician.id,
        bagType: input.data.bagType,
        anticoagulantSolution: input.data.anticoagulantSolution,
        lotNo: input.data.lotNo,
      })
      .returning();
    if (!donation) {
      throw new Error("Failed to record donation");
    }

    const [unit] = await tx
      .insert(bloodUnits)
      .values({
        donationId: donation.id,
        unitNumber: input.data.unitNumber,
        component: "whole_blood",
        expiryAt,
        expiryPolicyVersionId: policy.version.id,
        centerId,
        status: "quarantined",
      })
      .onConflictDoNothing()
      .returning();
    if (!unit) {
      throw new DonorError("UNIT_NUMBER_TAKEN");
    }

    await tx.insert(unitEvents).values({
      unitId: unit.id,
      eventType: "donation_collected",
      fromStatus: null,
      toStatus: "quarantined",
      actorId: input.actor.id,
      eventAt: now,
      reasonCode: "donation_collected",
      meta: { donationId: donation.id },
    });
    const orders = await tx.insert(labTestOrders).values(
      requiredTests.value.map((testCode) => ({
        unitId: unit.id,
        testCode,
        status: "pending",
      })),
    ).returning();
    await tx
      .update(donorRegistry)
      .set({
        fitness: "fit",
        deferredUntil: null,
        lastDonationAt: now,
        lastCenterId: centerId,
      })
      .where(eq(donorRegistry.registryNo, registry.registryNo));
    await tx
      .update(visits)
      .set({ status: "collected" })
      .where(eq(visits.id, visit.id));

    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "donation_create", "donation", donation.id, {
        unitId: unit.id,
        donorCardIssued: visit.donorCardNo === null,
      }),
    );
    return { donation, unit, labTestOrders: orders, donorCardNo };
  });
}
export async function listVisits(centerId: string, status: "screening" | "accepted") {
  return db
    .select({ visit: visits, donor: donors, a: assessments, lastDonationAt: donorRegistry.lastDonationAt })
    .from(visits)
    .innerJoin(donors, eq(donors.id, visits.donorId))
    .leftJoin(assessments, eq(assessments.visitId, visits.id))
    .leftJoin(donorRegistry, eq(donorRegistry.idIdx, donors.nationalIdIdx))
    .where(and(eq(visits.centerId, centerId), eq(visits.status, status)))
    .orderBy(asc(visits.visitAt))
    .limit(100);
}