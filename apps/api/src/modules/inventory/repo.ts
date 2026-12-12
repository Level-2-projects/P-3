import {
  and,
  desc,
  eq,
  exists,
  gte,
  gt,
  inArray,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import {
  bloodUnits,
  bloodCenters,
  centerLicenses,
  donations,
  policyParameters,
  policyVersions,
  reservationItems,
  storageTemperatureLogs,
  unitEvaluations,
  type User,
  visits,
  auditEvents,
} from "../../core/db/schema/index.js";
import { InventoryError } from "./errors.js";
import type {
  CreateTemperatureLogInput,
  InventoryQuery,
  TemperatureLogQuery,
  UnitEvaluationInput,
  UnitRemovalInput,
} from "./schema.js";

async function assertStorageCenter(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  centerId: string,
): Promise<void> {
  const now = new Date();
  const [center] = await executor
    .select({ id: bloodCenters.id })
    .from(bloodCenters)
    .where(
      and(
        eq(bloodCenters.id, centerId),
        eq(bloodCenters.type, "storage"),
        eq(bloodCenters.status, "active"),
        exists(
          executor
            .select({ id: centerLicenses.id })
            .from(centerLicenses)
            .where(
              and(
                eq(centerLicenses.centerId, bloodCenters.id),
                eq(centerLicenses.activity, "store"),
                lte(centerLicenses.validFrom, now),
                gte(centerLicenses.validTo, now),
              ),
            ),
        ),
      ),
    )
    .limit(1);
  if (!center) {
    throw new InventoryError("CENTER_NOT_ASSIGNED");
  }
}

const GROUP_PARTS = {
  "A+": { abo: "A", rh: "positive" },
  "A-": { abo: "A", rh: "negative" },
  "B+": { abo: "B", rh: "positive" },
  "B-": { abo: "B", rh: "negative" },
  "AB+": { abo: "AB", rh: "positive" },
  "AB-": { abo: "AB", rh: "negative" },
  "O+": { abo: "O", rh: "positive" },
  "O-": { abo: "O", rh: "negative" },
} as const;

function groupParts(group: keyof typeof GROUP_PARTS) {
  return GROUP_PARTS[group];
}

function nextPage<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items,
    nextCursor: hasMore ? items[items.length - 1]?.id ?? null : null,
  };
}

export async function getUnitByNumber(centerId: string, unitNumber: string) {
  const [unit] = await db
    .select()
    .from(bloodUnits)
    .where(
      and(
        eq(bloodUnits.centerId, centerId),
        eq(bloodUnits.unitNumber, unitNumber),
      ),
    )
    .limit(1);
  return unit ?? null;
}

export async function listDonationUnits(centerId: string, donationId: string) {
  const [donation] = await db
    .select({ id: donations.id })
    .from(donations)
    .innerJoin(visits, eq(visits.id, donations.visitId))
    .where(and(eq(donations.id, donationId), eq(visits.centerId, centerId)))
    .limit(1);
  if (!donation) {
    throw new InventoryError("DONATION_NOT_FOUND");
  }

  return db
    .select()
    .from(bloodUnits)
    .where(
      and(
        eq(bloodUnits.donationId, donationId),
        eq(bloodUnits.centerId, centerId),
      ),
    )
    .orderBy(bloodUnits.unitNumber);
}

export async function listInventory(
  centerId: string,
  query: InventoryQuery,
) {
  await assertStorageCenter(db, centerId);
  const conditions = [eq(bloodUnits.centerId, centerId)];
  if (query.group) {
    const { abo, rh } = groupParts(query.group);
    conditions.push(eq(bloodUnits.abo, abo));
    conditions.push(eq(bloodUnits.rh, rh));
  }
  if (query.component) {
    conditions.push(eq(bloodUnits.componentType, query.component));
  }
  if (query.status) {
    conditions.push(eq(bloodUnits.status, query.status));
  }
  if (query.expiring_within_days) {
    const now = new Date();
    const until = new Date(
      now.getTime() + query.expiring_within_days * 24 * 60 * 60 * 1000,
    );
    conditions.push(
      gt(bloodUnits.expiryAt, now),
      lte(bloodUnits.expiryAt, until),
    );
  }

  if (query.cursor) {
    const [cursorUnit] = await db
      .select({ id: bloodUnits.id, expiryAt: bloodUnits.expiryAt })
      .from(bloodUnits)
      .where(and(eq(bloodUnits.id, query.cursor), eq(bloodUnits.centerId, centerId)))
      .limit(1);
    if (!cursorUnit) {
      throw new InventoryError("INVALID_CURSOR");
    }
    conditions.push(
      or(
        gt(bloodUnits.expiryAt, cursorUnit.expiryAt),
        and(
          eq(bloodUnits.expiryAt, cursorUnit.expiryAt),
          gt(bloodUnits.id, cursorUnit.id),
        ),
      )!,
    );
  }

  const rows = await db
    .select()
    .from(bloodUnits)
    .where(and(...conditions))
    .orderBy(bloodUnits.expiryAt, bloodUnits.id)
    .limit(query.limit + 1);
  return nextPage(rows, query.limit);
}

export async function listExpiredUnits(centerId: string) {
  await assertStorageCenter(db, centerId);
  const now = new Date();
  return db
    .select()
    .from(bloodUnits)
    .where(
      and(
        eq(bloodUnits.centerId, centerId),
        lt(bloodUnits.expiryAt, now),
        inArray(bloodUnits.status, ["quarantined", "released", "reserved"]),
      ),
    )
    .orderBy(bloodUnits.expiryAt, bloodUnits.id);
}

export async function createTemperatureLog(input: {
  actor: User;
  data: CreateTemperatureLogInput;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new InventoryError("CENTER_NOT_ASSIGNED");
  }

  return db.transaction(async (tx) => {
    await assertStorageCenter(tx, centerId);
    const [policy] = await tx
      .select({ id: policyVersions.id })
      .from(policyVersions)
      .where(eq(policyVersions.status, "active"))
      .orderBy(desc(policyVersions.versionNo))
      .limit(1);
    if (!policy) {
      throw new InventoryError("TEMPERATURE_POLICY_NOT_CONFIGURED");
    }

    const parameters = await tx
      .select({
        appliesTo: policyParameters.appliesTo,
        value: policyParameters.value,
      })
      .from(policyParameters)
      .where(
        and(
          eq(policyParameters.policyVersionId, policy.id),
          eq(policyParameters.code, "unit.storage.temp_c"),
        ),
      );
    const componentPolicy =
      parameters.find((parameter) => parameter.appliesTo === "red_cells") ??
      parameters[0];
    if (
      !componentPolicy ||
      typeof componentPolicy.value !== "object" ||
      componentPolicy.value === null ||
      !("min" in componentPolicy.value) ||
      !("max" in componentPolicy.value) ||
      typeof componentPolicy.value.min !== "number" ||
      typeof componentPolicy.value.max !== "number"
    ) {
      throw new InventoryError("TEMPERATURE_POLICY_NOT_CONFIGURED");
    }

    const recordedAt = input.data.recordedAt
      ? new Date(input.data.recordedAt)
      : new Date();
    const deviation =
      input.data.valueC < componentPolicy.value.min ||
      input.data.valueC > componentPolicy.value.max;
    const [log] = await tx
      .insert(storageTemperatureLogs)
      .values({
        centerId,
        deviceLabel: input.data.deviceLabel,
        recordedAt,
        valueC: input.data.valueC,
        recordedBy: input.actor.id,
        deviation,
        actionTaken: input.data.actionTaken,
      })
      .returning();
    if (!log) {
      throw new Error("Failed to record storage temperature");
    }
    return log;
  });
}

export async function listTemperatureLogs(
  centerId: string,
  query: TemperatureLogQuery,
) {
  await assertStorageCenter(db, centerId);
  const conditions = [eq(storageTemperatureLogs.centerId, centerId)];
  if (query.cursor) {
    const [cursorLog] = await db
      .select({
        id: storageTemperatureLogs.id,
        recordedAt: storageTemperatureLogs.recordedAt,
      })
      .from(storageTemperatureLogs)
      .where(
        and(
          eq(storageTemperatureLogs.id, query.cursor),
          eq(storageTemperatureLogs.centerId, centerId),
        ),
      )
      .limit(1);
    if (!cursorLog) {
      throw new InventoryError("INVALID_CURSOR");
    }
    conditions.push(
      or(
        lt(storageTemperatureLogs.recordedAt, cursorLog.recordedAt),
        and(
          eq(storageTemperatureLogs.recordedAt, cursorLog.recordedAt),
          lt(storageTemperatureLogs.id, cursorLog.id),
        ),
      )!,
    );
  }
  const rows = await db
    .select()
    .from(storageTemperatureLogs)
    .where(and(...conditions))
    .orderBy(desc(storageTemperatureLogs.recordedAt), desc(storageTemperatureLogs.id))
    .limit(query.limit + 1);
  return nextPage(rows, query.limit);
}

function audit(
  actor: User,
  requestId: string,
  action: string,
  unitId: string,
  meta: Record<string, unknown>,
) {
  return {
    actorId: actor.id,
    actorRole: actor.role,
    institutionId: actor.institutionId,
    centerId: actor.centerId,
    action,
    entityType: "blood_unit",
    entityId: unitId,
    outcome: "success" as const,
    requestId,
    meta,
  };
}

export async function removeUnit(input: {
  actor: User;
  unitId: string;
  data: UnitRemovalInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new InventoryError("CENTER_NOT_ASSIGNED");
  }

  return db.transaction(async (tx) => {
    const [unit] = await tx
      .select({
        id: bloodUnits.id,
        status: bloodUnits.status,
        version: bloodUnits.version,
        expiryAt: bloodUnits.expiryAt,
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
      throw new InventoryError("UNIT_NOT_FOUND");
    }

    const now = new Date();
    if (
      !["quarantined", "released", "reserved", "expired", "recalled"].includes(
        unit.status,
      ) ||
      (unit.status !== "recalled" && unit.expiryAt > now)
    ) {
      throw new InventoryError("UNIT_STATE_CONFLICT");
    }
    const [activeReservation] = await tx
      .select({ id: reservationItems.id })
      .from(reservationItems)
      .where(
        and(
          eq(reservationItems.unitId, unit.id),
          eq(reservationItems.active, true),
        ),
      )
      .limit(1);
    if (activeReservation) {
      throw new InventoryError("UNIT_STATE_CONFLICT");
    }

    let version = unit.version;
    if (unit.status !== "expired" && unit.status !== "recalled") {
      await tx.execute(sql`
        SELECT public.transition_unit(
          ${unit.id}::uuid,
          'expired'::public.unit_status,
          ${input.actor.id}::uuid,
          ${input.data.reasonCode}::text,
          ${version}::integer
        )
      `);
      version += 1;
    }
    await tx.execute(sql`
      SELECT public.transition_unit(
        ${unit.id}::uuid,
        'discarded'::public.unit_status,
        ${input.actor.id}::uuid,
        ${input.data.reasonCode}::text,
        ${version}::integer
      )
    `);
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "unit_removal", unit.id, {
        previousStatus: unit.status,
        reasonCode: input.data.reasonCode,
        note: input.data.note,
      }),
    );
    return { id: unit.id, status: "discarded" as const };
  });
}

export async function evaluateUnit(input: {
  actor: User;
  unitId: string;
  data: UnitEvaluationInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) {
    throw new InventoryError("CENTER_NOT_ASSIGNED");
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
      throw new InventoryError("UNIT_NOT_FOUND");
    }
    if (
      (unit.status !== "returned" && unit.status !== "recalled") ||
      (input.data.outcome === "fail" && unit.status !== "returned")
    ) {
      throw new InventoryError("UNIT_STATE_CONFLICT");
    }

    const [evaluation] = await tx
      .insert(unitEvaluations)
      .values({
        unitId: unit.id,
        evaluatedBy: input.actor.id,
        outcome: input.data.outcome,
        reasonCode: input.data.reasonCode,
        note: input.data.note,
      })
      .returning();
    if (!evaluation) {
      throw new Error("Failed to record unit evaluation");
    }

    let status: "returned" | "quarantined" | "discarded" = "returned";
    if (input.data.outcome === "pass" || input.data.outcome === "discard") {
      status = input.data.outcome === "pass" ? "quarantined" : "discarded";
      await tx.execute(sql`
        SELECT public.transition_unit(
          ${unit.id}::uuid,
          ${status}::public.unit_status,
          ${input.actor.id}::uuid,
          ${input.data.reasonCode}::text,
          ${unit.version}::integer
        )
      `);
    }

    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "unit_evaluation", unit.id, {
        outcome: input.data.outcome,
        reasonCode: input.data.reasonCode,
      }),
    );
    return { evaluation, status };
  });
}
