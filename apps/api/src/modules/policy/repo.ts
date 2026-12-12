import {
  and,
  desc,
  eq,
  inArray,
  sql,
} from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import {
  auditEvents,
  policyParameters,
  policyVersions,
  type User,
} from "../../core/db/schema/index.js";
import { PolicyError } from "./errors.js";
import type { PolicyDraftInput, PolicySignoffInput } from "./schema.js";

type PolicyChangeSummary = {
  code: string;
  appliesTo: string | null;
  from: string;
  to: string;
  medical: boolean;
};

type PolicyAuditMeta = {
  baseVersionId?: string;
  changes?: PolicyChangeSummary[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPolicyAuditMeta(value: unknown): PolicyAuditMeta {
  if (!isRecord(value)) return {};

  const changes = Array.isArray(value.changes)
    ? value.changes.filter(
        (change): change is PolicyChangeSummary =>
          isRecord(change) &&
          typeof change.code === "string" &&
          (typeof change.appliesTo === "string" ||
            change.appliesTo === null) &&
          typeof change.from === "string" &&
          typeof change.to === "string" &&
          typeof change.medical === "boolean",
      )
    : undefined;

  return {
    baseVersionId:
      typeof value.baseVersionId === "string"
        ? value.baseVersionId
        : undefined,
    changes,
  };
}

function displayPolicyValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function parsePolicyValue(raw: string, previous: unknown, tighten: string | null) {
  if (tighten === "up" || tighten === "down") {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new PolicyError("INVALID_POLICY_VALUE");
    }
    return value;
  }

  if (tighten === "narrow" || tighten === "add_only") {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      throw new PolicyError("INVALID_POLICY_VALUE");
    }
  }

  if (typeof previous === "number") {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new PolicyError("INVALID_POLICY_VALUE");
    }
    return value;
  }

  if (typeof previous === "boolean") {
    if (raw !== "true" && raw !== "false") {
      throw new PolicyError("INVALID_POLICY_VALUE");
    }
    return raw === "true";
  }

  if (Array.isArray(previous) || isRecord(previous)) {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      throw new PolicyError("INVALID_POLICY_VALUE");
    }
  }

  return raw;
}

function assertTightening(
  tighten: string | null,
  previous: unknown,
  next: unknown,
): void {
  if (tighten === "up" || tighten === "down") {
    if (typeof previous !== "number" || typeof next !== "number") {
      throw new PolicyError("INVALID_POLICY_VALUE");
    }
    if (
      (tighten === "up" && next < previous) ||
      (tighten === "down" && next > previous)
    ) {
      throw new PolicyError("POLICY_TIGHTENING_VIOLATION");
    }
    return;
  }

  if (tighten === "narrow") {
    if (
      !isRecord(previous) ||
      !isRecord(next) ||
      typeof previous.min !== "number" ||
      typeof previous.max !== "number" ||
      typeof next.min !== "number" ||
      typeof next.max !== "number" ||
      next.min < previous.min ||
      next.max > previous.max ||
      next.min > next.max
    ) {
      throw new PolicyError("POLICY_TIGHTENING_VIOLATION");
    }
    return;
  }

  if (tighten === "add_only") {
    if (!Array.isArray(previous) || !Array.isArray(next)) {
      throw new PolicyError("INVALID_POLICY_VALUE");
    }
    const nextValues = new Set(next.map((value) => JSON.stringify(value)));
    if (previous.some((value) => !nextValues.has(JSON.stringify(value)))) {
      throw new PolicyError("POLICY_TIGHTENING_VIOLATION");
    }
  }
}

function assertHardLimits(
  value: unknown,
  minHard: unknown,
  maxHard: unknown,
): void {
  if (typeof value === "number") {
    if (
      (typeof minHard === "number" && value < minHard) ||
      (typeof maxHard === "number" && value > maxHard)
    ) {
      throw new PolicyError("POLICY_HARD_LIMIT_VIOLATION");
    }
    return;
  }

  if (!isRecord(value)) return;

  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "number") continue;
    const minBound = isRecord(minHard)
      ? minHard[key]
      : key === "min"
        ? minHard
        : undefined;
    const maxBound = isRecord(maxHard)
      ? maxHard[key]
      : key === "max"
        ? maxHard
        : undefined;

    if (
      (typeof minBound === "number" && entry < minBound) ||
      (typeof maxBound === "number" && entry > maxBound)
    ) {
      throw new PolicyError("POLICY_HARD_LIMIT_VIOLATION");
    }
  }
}

async function findDraftAuditMeta(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  versionId: string,
): Promise<PolicyAuditMeta> {
  const [event] = await executor
    .select({ meta: auditEvents.meta })
    .from(auditEvents)
    .where(
      and(
        eq(auditEvents.action, "policy_draft_create"),
        eq(auditEvents.entityId, versionId),
      ),
    )
    .orderBy(desc(auditEvents.recordedAt))
    .limit(1);

  return readPolicyAuditMeta(event?.meta);
}

async function assertDraftBaseIsCurrent(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  versionId: string,
): Promise<void> {
  const meta = await findDraftAuditMeta(executor, versionId);
  const [active] = await executor
    .select({ id: policyVersions.id })
    .from(policyVersions)
    .where(eq(policyVersions.status, "active"))
    .for("update")
    .limit(1);

  if (!active || active.id !== meta.baseVersionId) {
    throw new PolicyError("STALE_POLICY_DRAFT");
  }
}

async function activateVersion(
  executor: typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0],
  versionId: string,
  effectiveFrom: Date,
): Promise<void> {
  await executor
    .update(policyVersions)
    .set({ status: "archived" })
    .where(eq(policyVersions.status, "active"));
  await executor
    .update(policyVersions)
    .set({ status: "active", effectiveFrom })
    .where(eq(policyVersions.id, versionId));
}

export async function getActivePolicy() {
  const [version] = await db
    .select()
    .from(policyVersions)
    .where(eq(policyVersions.status, "active"))
    .orderBy(desc(policyVersions.versionNo))
    .limit(1);

  if (!version) return null;

  const parameters = await db
    .select()
    .from(policyParameters)
    .where(eq(policyParameters.policyVersionId, version.id))
    .orderBy(policyParameters.code, policyParameters.appliesTo);

  return {
    id: version.id,
    versionNo: version.versionNo,
    effectiveFrom: version.effectiveFrom,
    parameters: parameters.map((parameter) => ({
      code: parameter.code,
      class: parameter.class,
      appliesTo: parameter.appliesTo || null,
      value: displayPolicyValue(parameter.value),
      unit: parameter.unit,
      minHard: parameter.minHard,
      maxHard: parameter.maxHard,
      tighten: parameter.tighten ?? "none",
      sourceRef: parameter.sourceRef,
      verificationStatus: parameter.verificationStatus,
    })),
  };
}

export async function listPolicyDrafts(limit: number) {
  const versions = await db
    .select()
    .from(policyVersions)
    .where(inArray(policyVersions.status, ["draft", "pending"]))
    .orderBy(desc(policyVersions.versionNo))
    .limit(limit);

  if (versions.length === 0) return [];

  const versionIds = versions.map((version) => version.id);
  const [parameters, events] = await Promise.all([
    db
      .select()
      .from(policyParameters)
      .where(inArray(policyParameters.policyVersionId, versionIds)),
    db
      .select({
        entityId: auditEvents.entityId,
        recordedAt: auditEvents.recordedAt,
        meta: auditEvents.meta,
      })
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.action, "policy_draft_create"),
          inArray(auditEvents.entityId, versionIds),
        ),
      ),
  ]);
  const parametersByVersion = new Map<string, typeof parameters>();
  const eventByVersion = new Map<string, (typeof events)[number]>();

  for (const parameter of parameters) {
    const current =
      parametersByVersion.get(parameter.policyVersionId) ?? [];
    current.push(parameter);
    parametersByVersion.set(parameter.policyVersionId, current);
  }
  for (const event of events) {
    if (event.entityId) eventByVersion.set(event.entityId, event);
  }

  return versions.map((version) => {
    const event = eventByVersion.get(version.id);
    const meta = readPolicyAuditMeta(event?.meta);
    return {
      id: version.id,
      versionNo: version.versionNo,
      status: version.status === "archived" ? "retired" : version.status,
      createdBy: version.createdBy,
      approvedBy: version.approvedBy,
      clinicalSignoffName: version.clinicalSignoffName,
      clinicalSignoffRef: version.clinicalSignoffRef,
      changeReason: version.changeReason ?? "",
      createdAt: event?.recordedAt ?? null,
      changes: meta.changes ?? [],
      parameters: parametersByVersion.get(version.id) ?? [],
    };
  });
}

export async function createPolicyDraft(input: {
  actor: User;
  data: PolicyDraftInput;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(8842101)`);
    const [active] = await tx
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.status, "active"))
      .for("update")
      .limit(1);

    if (!active) {
      throw new PolicyError("ACTIVE_POLICY_NOT_FOUND");
    }

    const activeParameters = await tx
      .select()
      .from(policyParameters)
      .where(eq(policyParameters.policyVersionId, active.id))
      .for("update");
    const parameterByKey = new Map(
      activeParameters.map((parameter) => [
        `${parameter.code}\u0000${parameter.appliesTo}`,
        parameter,
      ]),
    );
    const changedKeys = new Set<string>();
    const changes: PolicyChangeSummary[] = [];
    const changedParameters = new Map<
      string,
      (typeof activeParameters)[number]
    >();

    for (const change of input.data.changes) {
      const appliesTo = change.appliesTo ?? "";
      const key = `${change.code}\u0000${appliesTo}`;
      const previous = parameterByKey.get(key);
      if (!previous || changedKeys.has(key)) {
        throw new PolicyError("POLICY_CHANGE_NOT_FOUND");
      }

      const value = parsePolicyValue(
        change.value,
        previous.value,
        previous.tighten,
      );
      assertTightening(previous.tighten, previous.value, value);
      assertHardLimits(value, previous.minHard, previous.maxHard);
      changedKeys.add(key);
      changedParameters.set(key, {
        ...previous,
        value,
        verificationStatus:
          previous.class === "medical"
            ? "unverified"
            : previous.verificationStatus,
      });
      changes.push({
        code: previous.code,
        appliesTo: previous.appliesTo || null,
        from: displayPolicyValue(previous.value),
        to: displayPolicyValue(value),
        medical: previous.class === "medical",
      });
    }

    const [nextVersion] = await tx
      .select({
        versionNo:
          sql<number>`coalesce(max(${policyVersions.versionNo}), 0)::int + 1`,
      })
      .from(policyVersions);
    const versionNo = nextVersion?.versionNo;
    if (!versionNo) {
      throw new Error("Failed to determine the next policy version");
    }

    const [version] = await tx
      .insert(policyVersions)
      .values({
        versionNo,
        status: "draft",
        createdBy: input.actor.id,
        changeReason: input.data.changeReason,
      })
      .returning();

    if (!version) {
      throw new Error("Failed to create policy draft");
    }

    await tx.insert(policyParameters).values(
      activeParameters.map((parameter) => {
        const key = `${parameter.code}\u0000${parameter.appliesTo}`;
        const changed = changedParameters.get(key);
        return {
          policyVersionId: version.id,
          code: parameter.code,
          class: parameter.class,
          appliesTo: parameter.appliesTo,
          value: changed?.value ?? parameter.value,
          unit: parameter.unit,
          minHard: parameter.minHard,
          maxHard: parameter.maxHard,
          tighten: parameter.tighten,
          sourceDocument: parameter.sourceDocument,
          sourceRef: parameter.sourceRef,
          verificationStatus:
            changed?.verificationStatus ?? parameter.verificationStatus,
        };
      }),
    );

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "policy_draft_create",
      entityType: "policy",
      entityId: version.id,
      outcome: "success",
      requestId: input.requestId,
      meta: {
        baseVersionId: active.id,
        changes,
      },
    });

    return { version, changes };
  });
}

export async function approvePolicyDraft(input: {
  versionId: string;
  actor: User;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const [version] = await tx
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.id, input.versionId))
      .for("update")
      .limit(1);

    if (!version || (version.status !== "draft" && version.status !== "pending")) {
      throw new PolicyError("POLICY_DRAFT_NOT_FOUND");
    }
    if (version.createdBy === input.actor.id) {
      throw new PolicyError("POLICY_AUTHOR_CANNOT_APPROVE");
    }
    if (version.approvedBy) {
      throw new PolicyError("POLICY_STATE_CONFLICT");
    }
    await assertDraftBaseIsCurrent(tx, version.id);

    const meta = await findDraftAuditMeta(tx, version.id);
    const requiresSignoff = meta.changes?.some((change) => change.medical) ?? false;
    const status = requiresSignoff ? "pending" : "active";
    const now = new Date();

    if (!requiresSignoff) {
      await activateVersion(tx, version.id, now);
    }

    const [updated] = await tx
      .update(policyVersions)
      .set({
        approvedBy: input.actor.id,
        status,
        effectiveFrom: requiresSignoff ? null : now,
      })
      .where(eq(policyVersions.id, version.id))
      .returning();

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "policy_draft_approve",
      entityType: "policy",
      entityId: version.id,
      outcome: "success",
      requestId: input.requestId,
      meta: { status },
    });

    return updated;
  });
}

export async function signoffPolicyDraft(input: {
  versionId: string;
  actor: User;
  data: PolicySignoffInput;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const [version] = await tx
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.id, input.versionId))
      .for("update")
      .limit(1);

    if (!version || version.status !== "pending" || !version.approvedBy) {
      throw new PolicyError("POLICY_STATE_CONFLICT");
    }

    const meta = await findDraftAuditMeta(tx, version.id);
    if (!meta.changes?.some((change) => change.medical)) {
      throw new PolicyError("CLINICAL_SIGNOFF_NOT_REQUIRED");
    }
    await assertDraftBaseIsCurrent(tx, version.id);

    const now = new Date();
    await activateVersion(tx, version.id, now);
    const [updated] = await tx
      .update(policyVersions)
      .set({
        status: "active",
        effectiveFrom: now,
        clinicalSignoffName: input.data.clinicalSignoffName,
        clinicalSignoffRef: input.data.clinicalSignoffRef,
      })
      .where(eq(policyVersions.id, version.id))
      .returning();

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "policy_draft_signoff",
      entityType: "policy",
      entityId: version.id,
      outcome: "success",
      requestId: input.requestId,
      meta: { clinicalSignoffName: input.data.clinicalSignoffName },
    });

    return updated;
  });
}
