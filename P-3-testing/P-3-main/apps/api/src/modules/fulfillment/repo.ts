import crypto from "node:crypto";
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import {
  decryptPatientField,
} from "../../core/security/patient-data.js";
import { auditEvents, bloodCenters, centerLicenses, institutions, policyParameters, policyVersions, users } from "../../core/db/schema/index.js";
import { bloodRequests } from "../../core/db/schema/7-requests/blood_requests.js";
import { offers } from "../../core/db/schema/7-requests/offers.js";
import { patients } from "../../core/db/schema/7-requests/patients.js";
import { bloodUnits } from "../../core/db/schema/4-units/blood-units.js";
import { reservationItems } from "../../core/db/schema/6-reservations and storage/reservation_items.js";
import { patientSamples } from "../../core/db/schema/8-fulfillment/patient-samples.js";
import { crossmatchRecords } from "../../core/db/schema/8-fulfillment/crossmatch-records.js";
import { formIssuances } from "../../core/db/schema/8-fulfillment/form-issuances.js";
import { FulfillmentError } from "./errors.js";
import type {
  CrossmatchReviewInput,
  CrossmatchInput,
  OfferListQuery,
  PaperVerificationInput,
  PatientSampleInput,
  TypingInput,
  TypingReviewInput,
} from "./schema.js";
import type { User } from "../../core/db/schema/1-core/users.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function requestTraceId(value?: string): string {
  return value?.trim().slice(0, 100) || crypto.randomUUID();
}

function audit(
  actor: User,
  traceId: string | undefined,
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
    requestId: requestTraceId(traceId),
    meta,
  };
}

function requireCenter(actor: User): string {
  if (!actor.centerId) throw new FulfillmentError("CENTER_NOT_ASSIGNED");
  return actor.centerId;
}

async function assertOfferCenter(tx: Tx, offerId: string, centerId: string) {
  const [offer] = await tx
    .select()
    .from(offers)
    .where(and(eq(offers.id, offerId), eq(offers.centerId, centerId)))
    .for("update")
    .limit(1);
  if (!offer) throw new FulfillmentError("OFFER_NOT_FOUND");
  return offer;
}
type TransferStatus = "dispatched" | "received" | "returned";

function toTransferStatus(status: string | null | undefined): TransferStatus | undefined {
  switch (status) {
    case "in_transit":
      return "dispatched";
    case "received":
      return "received";
    case "returned":
      return "returned";
    default:
      return undefined;
  }
}
export async function listOffers(
  actor: User,
  query: OfferListQuery,
) {
  const centerId = requireCenter(actor);
  const conditions = [eq(offers.centerId, centerId)];
  if (query.cursor) {
    const [cursor] = await db
      .select({ id: offers.id })
      .from(offers)
      .where(and(eq(offers.id, query.cursor), eq(offers.centerId, centerId)))
      .limit(1);
    if (!cursor) throw new FulfillmentError("INVALID_INPUT");
    conditions.push(lt(offers.id, cursor.id));
  }
  const rows = await db
    .select({
      offerId: offers.id,
      offerStatus: offers.status,
      qtyrequestedOffered: offers.qtyrequestedOffered,
      holdUntil: offers.holdUntil,
      fulfillmentDeadline: offers.fulfillmentDeadline,
      requestId: bloodRequests.id,
      requestPaperAuthorization: bloodRequests.paperAuthorization,
      institutionName: institutions.name,
      component: bloodRequests.component,
      abo: bloodRequests.abo,
      rh: bloodRequests.rh,
      qtyrequestedRequested: bloodRequests.qtyrequestedRequested,
      qtyrequestedApproved: bloodRequests.qtyrequestedApproved,
      priority: bloodRequests.priority,
      requiredBy: bloodRequests.requiredBy,
    })
    .from(offers)
    .innerJoin(bloodRequests, eq(bloodRequests.id, offers.requestId))
    .innerJoin(institutions, eq(institutions.id, bloodRequests.institutionId))
    .where(and(...conditions))
    .orderBy(desc(offers.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;

  if (page.length === 0) {
    return {
      items: [],
      nextCursor: null,
    };
  }

  const offerIds = page.map((row) => row.offerId);
  const requestIds = page.map((row) => row.requestId);

  const reservations = await db
    .select({
      offerId: reservationItems.offerId,
      itemId: reservationItems.id,
      unitId: bloodUnits.id,
      unitNumber: bloodUnits.unitNumber,
      abo: bloodUnits.abo,
      rh: bloodUnits.rh,
      expiryAt: bloodUnits.expiryAt,
      status: bloodUnits.status,
    })
    .from(reservationItems)
    .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
    .where(and(inArray(reservationItems.offerId, offerIds), eq(reservationItems.active, true)));

  const samples = await db
    .select({
      id: patientSamples.id,
      offerId: patientSamples.offerId,
      status: patientSamples.status,
      typedAbo: patientSamples.typedAbo,
      typedRh: patientSamples.typedRh,
      typedBy: patientSamples.typedBy,
      reviewedBy: patientSamples.reviewedBy,
    })
    .from(patientSamples)
    .where(inArray(patientSamples.offerId, offerIds))
    .orderBy(desc(patientSamples.receivedAt));

  const latestSampleByOffer = new Map<string, (typeof samples)[number]>();
  for (const sample of samples) {
    if (!latestSampleByOffer.has(sample.offerId)) {
      latestSampleByOffer.set(sample.offerId, sample);
    }
  }

  const requestRefs = await db
    .select({ requestId: bloodRequests.id })
    .from(bloodRequests)
    .where(inArray(bloodRequests.id, requestIds));
  const requestRefById = new Map(requestRefs.map((row) => [row.requestId, row.requestId]));

  const reservationIds = reservations.map((row) => row.itemId);
  const crossmatches = reservationIds.length === 0
    ? []
    : await db
        .select({
          id: crossmatchRecords.id,
          reservationItemId: crossmatchRecords.reservationItemId,
          result: crossmatchRecords.result,
          reviewDecision: crossmatchRecords.reviewDecision,
          reviewedAt: crossmatchRecords.reviewedAt,
        })
        .from(crossmatchRecords)
        .where(inArray(crossmatchRecords.reservationItemId, reservationIds))
        .orderBy(desc(crossmatchRecords.performedAt));

  const crossmatchByReservation = new Map<string, (typeof crossmatches)[number]>();
  for (const row of crossmatches) {
    if (!crossmatchByReservation.has(row.reservationItemId)) {
      crossmatchByReservation.set(row.reservationItemId, row);
    }
  }

const unitsByOffer = new Map<
    string,
    Array<{
      id: string;
      unitNumber: string;
      bloodGroup: string;
      expiryAt: string;
      reservationId: string;
      crossmatch: {
        id: string;
        result: "compatible" | "incompatible";
        reviewed: boolean;
      } | null;
      transferStatus: "dispatched" | "received" | "returned" | undefined;
    }>
  >();

  for (const reservation of reservations) {
    const bloodGroup = `${reservation.abo ?? ""}${
      reservation.rh === "positive"
        ? "+"
        : reservation.rh === "negative"
          ? "-"
          : ""
    }`;
    const xm = crossmatchByReservation.get(reservation.itemId);
    const transferStatus: "dispatched" | "received" | "returned" | undefined =
      reservation.status === "in_transit"
        ? "dispatched"
        : reservation.status === "received"
          ? "received"
          : reservation.status === "returned"
            ? "returned"
            : undefined;

    const mapped = {
      id: reservation.unitId,
      unitNumber: reservation.unitNumber,
      bloodGroup,
      expiryAt: reservation.expiryAt.toISOString(),
      reservationId: reservation.itemId,
      crossmatch: xm
        ? {
            id: xm.id,
            result: (xm.result === "incompatible"
              ? "incompatible"
              : "compatible") as "compatible" | "incompatible",
            reviewed: xm.reviewDecision === "confirmed" && Boolean(xm.reviewedAt),
          }
        : null,
      transferStatus,
    };

    const list = unitsByOffer.get(reservation.offerId) ?? [];
    list.push(mapped);
    unitsByOffer.set(reservation.offerId, list);
  }
  const items = page.map((row) => {
    const sample = latestSampleByOffer.get(row.offerId);
    const sampleStatus = sample?.status === "typing_pending_review"
      ? "typed"
      : sample?.status === "typed"
        ? "reviewed"
        : sample?.status;
    return {
      id: row.offerId,
      requestId: row.requestId,
      requestReference: requestRefById.get(row.requestId),
      institutionName: row.institutionName,
      bloodGroup: `${row.abo ?? ""}${row.rh === "positive" ? "+" : row.rh === "negative" ? "-" : ""}`,
      component: row.component,
      qtyrequestedRequested: row.qtyrequestedRequested,
      qtyrequestedOffered: row.qtyrequestedOffered,
      priority: row.priority,
      status: row.offerStatus,
      holdUntil: row.holdUntil ? row.holdUntil.toISOString() : null,
      fulfillmentDeadline: row.fulfillmentDeadline ? row.fulfillmentDeadline.toISOString() : null,
      paperAuthorization: row.requestPaperAuthorization,
      sample: sample
        ? {
            id: sample.id,
            status: sampleStatus,
            typedAbo: sample.typedAbo,
            typedRh: sample.typedRh,
            typingId: sample.id,
            typedById: sample.typedBy ?? undefined,
          }
        : null,
      units: unitsByOffer.get(row.offerId) ?? [],
      handoverRecorded: row.offerStatus === "dispatched" || row.offerStatus === "received",
    };
  });

  return {
    items,
    nextCursor: hasMore ? page[page.length - 1]?.offerId ?? null : null,
  };
}

export async function approveOffer(input: {
  actor: User;
  offerId: string;
  requestId?: string;
}) {
  return db.transaction(async (tx) => {
    const [offer] = await tx
      .select()
      .from(offers)
      .where(eq(offers.id, input.offerId))
      .for("update")
      .limit(1);
    if (!offer) throw new FulfillmentError("OFFER_NOT_FOUND");

    const [request] = await tx
      .select()
      .from(bloodRequests)
      .where(
        and(
          eq(bloodRequests.id, offer.requestId),
          eq(bloodRequests.institutionId, input.actor.institutionId),
        ),
      )
      .for("update")
      .limit(1);
    if (!request) throw new FulfillmentError("OFFER_NOT_FOUND");
    if (
      offer.status !== "offered" ||
      request.status !== "Open" ||
      offer.qtyrequestedOffered > request.qtyrequestedRequested - (request.qtyrequestedApproved ?? 0) ||
      !offer.holdUntil ||
      offer.holdUntil <= new Date()
    ) {
      throw new FulfillmentError(
        offer.holdUntil && offer.holdUntil <= new Date()
          ? "OFFER_HOLD_EXPIRED"
          : "OFFER_STATE_CONFLICT",
      );
    }

    const [policy] = await tx
      .select({ id: policyVersions.id })
      .from(policyVersions)
      .where(eq(policyVersions.status, "active"))
      .orderBy(desc(policyVersions.versionNo))
      .limit(1);
    if (!policy) throw new FulfillmentError("ACTIVE_POLICY_NOT_CONFIGURED");
    const [deadlineRule] = await tx
      .select({ value: policyParameters.value })
      .from(policyParameters)
      .where(
        and(
          eq(policyParameters.policyVersionId, policy.id),
          eq(policyParameters.code, "ops.offer.fulfillment_deadline_min"),
          eq(policyParameters.verificationStatus, "verified"),
        ),
      )
      .limit(1);
    if (
      typeof deadlineRule?.value !== "number" ||
      deadlineRule.value <= 0 ||
      request.requiredBy <= new Date()
    ) {
      throw new FulfillmentError("ACTIVE_POLICY_NOT_CONFIGURED");
    }

    const now = new Date();
    const deadline = new Date(now.getTime() + deadlineRule.value * 60_000);
    if (deadline > request.requiredBy) {
      deadline.setTime(request.requiredBy.getTime());
    }
    const [updatedOffer] = await tx
      .update(offers)
      .set({ status: "approved", fulfillmentDeadline: deadline })
      .where(eq(offers.id, offer.id))
      .returning();
    if (!updatedOffer) throw new Error("Failed to approve offer");

    const qtyrequestedApproved = (request.qtyrequestedApproved ?? 0) + offer.qtyrequestedOffered;
    const isCovered = qtyrequestedApproved >= request.qtyrequestedRequested;
    await tx
      .update(bloodRequests)
      .set({
        qtyrequestedApproved: Math.min(qtyrequestedApproved, request.qtyrequestedRequested),
        status: isCovered ? "Covered" : "Open",
      })
      .where(eq(bloodRequests.id, request.id));

    if (isCovered) {
      const competing = await tx
        .select({ id: offers.id })
        .from(offers)
        .where(
          and(
            eq(offers.requestId, request.id),
            eq(offers.status, "offered"),
            sql`${offers.id} <> ${offer.id}::uuid`,
          ),
        )
        .for("update");
      for (const other of competing) {
        const held = await tx
          .select({
            id: reservationItems.id,
            unitId: bloodUnits.id,
            version: bloodUnits.version,
          })
          .from(reservationItems)
          .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
          .where(
            and(
              eq(reservationItems.offerId, other.id),
              eq(reservationItems.active, true),
            ),
          )
          .for("update");
        for (const item of held) {
          await tx.execute(sql`
            SELECT public.transition_unit(
              ${item.unitId}::uuid,
              'released'::public.unit_status,
              ${input.actor.id}::uuid,
              'request_covered'::text,
              ${item.version}::integer
            )
          `);
          await tx
            .update(reservationItems)
            .set({
              active: false,
              releasedAt: now,
              releaseReason: "request_covered",
            })
            .where(eq(reservationItems.id, item.id));
        }
        await tx
          .update(offers)
          .set({ status: "released" })
          .where(eq(offers.id, other.id));
      }
    }

    await tx.insert(auditEvents).values(
      audit(
        input.actor,
        input.requestId,
        "offer_approve",
        "offer",
        offer.id,
        { fulfillmentDeadline: deadline.toISOString(), policyVersionId: policy.id },
      ),
    );
    return updatedOffer;
  });
}

export async function verifyPaper(input: {
  actor: User;
  offerId: string;
  data: PaperVerificationInput;
  requestId?: string;
}) {
  const centerId = requireCenter(input.actor);
  return db.transaction(async (tx) => {
    const offer = await assertOfferCenter(tx, input.offerId, centerId);
    if (offer.status !== "approved") {
      throw new FulfillmentError("OFFER_STATE_CONFLICT");
    }
    const [request] = await tx
      .select({ id: bloodRequests.id, paperAuthorization: bloodRequests.paperAuthorization })
      .from(bloodRequests)
      .where(eq(bloodRequests.id, offer.requestId))
      .for("update")
      .limit(1);
    if (!request) throw new FulfillmentError("REQUEST_NOT_FOUND");
    if (request.paperAuthorization === "verified") {
      throw new FulfillmentError("REQUEST_STATE_CONFLICT");
    }
    await tx
      .update(bloodRequests)
      .set({ paperAuthorization: "verified" })
      .where(eq(bloodRequests.id, request.id));
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "paper_authorization_verify", "blood_request", request.id, {
        offerId: offer.id,
        note: input.data.note,
      }),
    );
    return { offerId: offer.id, paperAuthorization: "verified" as const };
  });
}

export async function receivePatientSample(input: {
  actor: User;
  offerId: string;
  data: PatientSampleInput;
  requestId?: string;
}) {
  const centerId = requireCenter(input.actor);
  return db.transaction(async (tx) => {
    const offer = await assertOfferCenter(tx, input.offerId, centerId);
    if (offer.status !== "approved") {
      throw new FulfillmentError("OFFER_STATE_CONFLICT");
    }
    const [request] = await tx
      .select({ paperAuthorization: bloodRequests.paperAuthorization })
      .from(bloodRequests)
      .where(eq(bloodRequests.id, offer.requestId))
      .limit(1);
    if (request?.paperAuthorization !== "verified") {
      throw new FulfillmentError("PAPER_VERIFICATION_REQUIRED");
    }
    const [existing] = await tx
      .select({ id: patientSamples.id })
      .from(patientSamples)
      .where(
        and(
          eq(patientSamples.offerId, offer.id),
          eq(patientSamples.status, "accepted"),
        ),
      )
      .limit(1);
    if (existing) throw new FulfillmentError("SAMPLE_STATE_CONFLICT");

    const [sample] = await tx
      .insert(patientSamples)
      .values({
        offerId: offer.id,
        tubeType: input.data.tubeType,
        receivedBy: input.actor.id,
        labelVerified: input.data.labelVerified,
        status: input.data.labelVerified ? "accepted" : "rejected",
      })
      .returning();
    if (!sample) throw new Error("Failed to record patient sample");
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "patient_sample_receive", "patient_sample", sample.id, {
        offerId: offer.id,
        labelVerified: input.data.labelVerified,
      }),
    );
    return sample;
  });
}

export async function getPatientIdentity(input: {
  actor: User;
  offerId: string;
  requestId?: string;
}) {
  const centerId = requireCenter(input.actor);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        offerId: offers.id,
        status: offers.status,
        requestId: bloodRequests.id,
        patientId: patients.id,
        fullNameEnc: patients.fullNameEnc,
        nationalIdEnc: patients.nationalIdEnc,
        addressEnc: patients.addressEnc,
        keyVer: patients.keyVer,
      })
      .from(offers)
      .innerJoin(bloodRequests, eq(bloodRequests.id, offers.requestId))
      .innerJoin(patients, eq(patients.id, bloodRequests.patientId))
      .where(and(eq(offers.id, input.offerId), eq(offers.centerId, centerId)))
      .limit(1);
    if (!row) throw new FulfillmentError("OFFER_NOT_FOUND");
    if (row.status !== "approved") {
      throw new FulfillmentError("OFFER_STATE_CONFLICT");
    }
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "patient_identity_view", "patient", row.patientId, {
        offerId: row.offerId,
        requestId: row.requestId,
      }),
    );
    return {
      fullName: decryptPatientField(row.fullNameEnc, "full_name", row.keyVer),
      nationalId: decryptPatientField(row.nationalIdEnc, "national_id", row.keyVer),
      address:
        row.addressEnc === null
          ? null
          : decryptPatientField(row.addressEnc, "address", row.keyVer),
    };
  });
}

export async function recordTyping(input: {
  actor: User;
  sampleId: string;
  data: TypingInput;
  requestId?: string;
}) {
  const centerId = requireCenter(input.actor);
  return db.transaction(async (tx) => {
    const [sample] = await tx
      .select({ sample: patientSamples, centerId: offers.centerId, status: offers.status })
      .from(patientSamples)
      .innerJoin(offers, eq(offers.id, patientSamples.offerId))
      .where(and(eq(patientSamples.id, input.sampleId), eq(offers.centerId, centerId)))
      .for("update")
      .limit(1);
    if (!sample) throw new FulfillmentError("SAMPLE_NOT_FOUND");
    if (sample.sample.status !== "accepted" || sample.status !== "approved") {
      throw new FulfillmentError("SAMPLE_STATE_CONFLICT");
    }
    const [updated] = await tx
      .update(patientSamples)
      .set({
        typedAbo: input.data.abo,
        typedRh: input.data.rh,
        typedBy: input.actor.id,
        reviewedBy: null,
        typingReviewedAt: null,
        status: "typing_pending_review",
      })
      .where(eq(patientSamples.id, sample.sample.id))
      .returning();
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "patient_sample_typing", "patient_sample", sample.sample.id, {
        abo: input.data.abo,
        rh: input.data.rh,
      }),
    );
    return updated;
  });
}

export async function reviewTyping(input: {
  actor: User;
  sampleId: string;
  data: TypingReviewInput;
  requestId?: string;
}) {
  const centerId = requireCenter(input.actor);
  return db.transaction(async (tx) => {
    const [sample] = await tx
      .select({ sample: patientSamples, centerId: offers.centerId })
      .from(patientSamples)
      .innerJoin(offers, eq(offers.id, patientSamples.offerId))
      .where(and(eq(patientSamples.id, input.sampleId), eq(offers.centerId, centerId)))
      .for("update")
      .limit(1);
    if (!sample) throw new FulfillmentError("SAMPLE_NOT_FOUND");
    if (
      sample.sample.status !== "typing_pending_review" ||
      !sample.sample.typedBy
    ) {
      throw new FulfillmentError("SAMPLE_STATE_CONFLICT");
    }
    if (sample.sample.typedBy === input.actor.id) {
      throw new FulfillmentError("SECOND_REVIEWER_REQUIRED");
    }
    const status = input.data.decision === "confirmed" ? "typed" : "accepted";
    const [updated] = await tx
      .update(patientSamples)
      .set({
        status,
        reviewedBy: input.actor.id,
        typingReviewedAt: new Date(),
      })
      .where(eq(patientSamples.id, sample.sample.id))
      .returning();
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "patient_sample_typing_review", "patient_sample", sample.sample.id, {
        decision: input.data.decision,
        note: input.data.note,
      }),
    );
    return updated;
  });
}

export async function recordCrossmatch(input: {
  actor: User;
  reservationId: string;
  data: CrossmatchInput;
  requestId?: string;
}) {
  const centerId = requireCenter(input.actor);
  return db.transaction(async (tx) => {
    const [reservation] = await tx
      .select({
        item: reservationItems,
        offer: offers,
        unit: bloodUnits,
      })
      .from(reservationItems)
      .innerJoin(offers, eq(offers.id, reservationItems.offerId))
      .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
      .where(
        and(
          eq(reservationItems.id, input.reservationId),
          eq(reservationItems.active, true),
          eq(offers.centerId, centerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!reservation) throw new FulfillmentError("RESERVATION_NOT_FOUND");
    if (reservation.offer.status !== "approved" || reservation.unit.status !== "reserved") {
      throw new FulfillmentError("OFFER_STATE_CONFLICT");
    }
    const [sample] = await tx
      .select()
      .from(patientSamples)
      .where(
        and(
          input.data.patientSampleId
            ? eq(patientSamples.id, input.data.patientSampleId)
            : undefined,
          eq(patientSamples.offerId, reservation.offer.id),
          eq(patientSamples.status, "typed"),
        ),
      )
      .orderBy(desc(patientSamples.typingReviewedAt))
      .limit(1);
    if (!sample || !sample.typedAbo || !sample.typedRh) {
      throw new FulfillmentError("SAMPLE_STATE_CONFLICT");
    }
    const [latest] = await tx
      .select({ id: crossmatchRecords.id })
      .from(crossmatchRecords)
      .where(
        and(
          eq(crossmatchRecords.reservationItemId, reservation.item.id),
          isNull(crossmatchRecords.reviewedAt),
        ),
      )
      .limit(1);
    if (latest) throw new FulfillmentError("CROSSMATCH_STATE_CONFLICT");

    const [record] = await tx
      .insert(crossmatchRecords)
      .values({
        reservationItemId: reservation.item.id,
        patientSampleId: sample.id,
        method: input.data.method,
        result: input.data.result,
        performedBy: input.actor.id,
      })
      .returning();
    if (!record) throw new Error("Failed to record crossmatch");
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "crossmatch_create", "crossmatch", record.id, {
        reservationItemId: reservation.item.id,
        result: record.result,
      }),
    );
    return record;
  });
}

export async function reviewCrossmatch(input: {
  actor: User;
  crossmatchId: string;
  data: CrossmatchReviewInput;
  requestId?: string;
}) {
  const centerId = requireCenter(input.actor);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        record: crossmatchRecords,
        item: reservationItems,
        offer: offers,
        unit: bloodUnits,
      })
      .from(crossmatchRecords)
      .innerJoin(reservationItems, eq(reservationItems.id, crossmatchRecords.reservationItemId))
      .innerJoin(offers, eq(offers.id, reservationItems.offerId))
      .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
      .where(
        and(
          eq(crossmatchRecords.id, input.crossmatchId),
          eq(offers.centerId, centerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!row) throw new FulfillmentError("CROSSMATCH_NOT_FOUND");
    if (row.record.reviewedAt) throw new FulfillmentError("CROSSMATCH_STATE_CONFLICT");
    if (row.record.performedBy === input.actor.id) {
      throw new FulfillmentError("SECOND_REVIEWER_REQUIRED");
    }
    const [updated] = await tx
      .update(crossmatchRecords)
      .set({
        reviewedBy: input.actor.id,
        reviewedAt: new Date(),
        reviewDecision: input.data.decision,
        reviewNote: input.data.note,
      })
      .where(eq(crossmatchRecords.id, row.record.id))
      .returning();
    if (!updated) throw new Error("Failed to review crossmatch");

    if (
      input.data.decision === "confirmed" &&
      row.record.result === "incompatible"
    ) {
      const { component, abo, rh } = row.unit;
      if (!component || !abo || !rh) {
        throw new FulfillmentError("CROSSMATCH_STATE_CONFLICT");
      }
      await tx.execute(sql`
        SELECT public.transition_unit(
          ${row.unit.id}::uuid,
          'released'::public.unit_status,
          ${input.actor.id}::uuid,
          'crossmatch_incompatible'::text,
          ${row.unit.version}::integer
        )
      `);
      await tx
        .update(reservationItems)
        .set({
          active: false,
          releasedAt: new Date(),
          releaseReason: "crossmatch_incompatible",
        })
        .where(eq(reservationItems.id, row.item.id));
      const [replacement] = await tx
        .select({ id: bloodUnits.id, version: bloodUnits.version })
        .from(bloodUnits)
        .where(
          and(
            eq(bloodUnits.centerId, row.unit.centerId),
            eq(bloodUnits.component, component),
            eq(bloodUnits.abo, abo),
            eq(bloodUnits.rh, rh),
            eq(bloodUnits.status, "released"),
            eq(bloodUnits.expiryException, false),
            gt(bloodUnits.expiryAt, row.offer.fulfillmentDeadline ?? new Date()),
            sql`${bloodUnits.id} <> ${row.unit.id}::uuid`,
            notExists(
              tx.select({ id: reservationItems.id }).from(reservationItems).where(
                and(eq(reservationItems.unitId, bloodUnits.id), eq(reservationItems.active, true)),
              ),
            ),
          ),
        )
        .orderBy(bloodUnits.expiryAt)
        .limit(1)
        .for("update", { skipLocked: true });

      if (replacement) {
        await tx.execute(sql`
          SELECT public.transition_unit(
            ${replacement.id}::uuid,
            'reserved'::public.unit_status,
            ${input.actor.id}::uuid,
            'crossmatch_replacement'::text,
            ${replacement.version}::integer
          )
        `);
        await tx.insert(reservationItems).values({
          offerId: row.offer.id,
          unitId: replacement.id,
        });
      } else {
        const siblingItems = await tx
          .select({ itemId: reservationItems.id, unitId: bloodUnits.id, version: bloodUnits.version })
          .from(reservationItems)
          .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
          .where(and(eq(reservationItems.offerId, row.offer.id), eq(reservationItems.active, true)))
          .for("update");
        for (const sibling of siblingItems) {
          await tx.execute(sql`
            SELECT public.transition_unit(
              ${sibling.unitId}::uuid,
              'released'::public.unit_status,
              ${input.actor.id}::uuid,
              'offer_failed'::text,
              ${sibling.version}::integer
            )
          `);
          await tx.update(reservationItems)
            .set({ active: false, releasedAt: new Date(), releaseReason: "offer_failed" })
            .where(eq(reservationItems.id, sibling.itemId));
        }
        await tx.update(offers).set({ status: "failed" }).where(eq(offers.id, row.offer.id));
        const [request] = await tx.select().from(bloodRequests)
          .where(eq(bloodRequests.id, row.offer.requestId)).for("update").limit(1);
        if (request) {
          const qtyrequestedApproved = Math.max(0, (request.qtyrequestedApproved ?? 0) - row.offer.qtyrequestedOffered);
          await tx.update(bloodRequests).set({
            qtyrequestedApproved,
            status: qtyrequestedApproved >= request.qtyrequestedRequested ? "Covered" : "Open",
          }).where(eq(bloodRequests.id, request.id));
        }
      }
    }
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "crossmatch_review", "crossmatch", row.record.id, {
        decision: input.data.decision,
        result: row.record.result,
        note: input.data.note,
      }),
    );
    return updated;
  });
}

export async function listCrossmatches(actor: User) {
  const centerId = requireCenter(actor);
  const reservations = await db
    .select({
      reservationItem: reservationItems,
      offer: offers,
      request: bloodRequests,
      institutionName: institutions.name,
      unit: bloodUnits,
      sample: patientSamples,
    })
    .from(reservationItems)
    .innerJoin(offers, eq(offers.id, reservationItems.offerId))
    .innerJoin(bloodRequests, eq(bloodRequests.id, offers.requestId))
    .innerJoin(institutions, eq(institutions.id, bloodRequests.institutionId))
    .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
    .innerJoin(
      patientSamples,
      and(
        eq(patientSamples.offerId, offers.id),
        eq(patientSamples.status, "typed"),
      ),
    )
    .where(
      and(
        eq(offers.centerId, centerId),
        eq(offers.status, "approved"),
        eq(reservationItems.active, true),
        eq(bloodUnits.status, "reserved"),
      ),
    )
    .orderBy(offers.id, reservationItems.id);

  if (reservations.length === 0) return [];

  const records = await db
    .select()
    .from(crossmatchRecords)
    .where(
      inArray(
        crossmatchRecords.reservationItemId,
        reservations.map(({ reservationItem }) => reservationItem.id),
      ),
    )
    .orderBy(crossmatchRecords.performedAt);
  const recordsByReservation = new Map<string, typeof records>();
  for (const record of records) {
    const list = recordsByReservation.get(record.reservationItemId) ?? [];
    list.push(record);
    recordsByReservation.set(record.reservationItemId, list);
  }

  return reservations.map((reservation) => {
    const latest = (recordsByReservation.get(reservation.reservationItem.id) ?? [])[0];
    const patientGroup = `${reservation.sample.typedAbo ?? ""}${reservation.sample.typedRh === "positive" ? "+" : reservation.sample.typedRh === "negative" ? "-" : ""}`;
    const unitGroup = `${reservation.unit.abo ?? ""}${reservation.unit.rh === "positive" ? "+" : reservation.unit.rh === "negative" ? "-" : ""}`;
    return {
      id: reservation.reservationItem.id,
      unitNumber: reservation.unit.unitNumber,
      unitGroup,
      expiryAt: reservation.unit.expiryAt.toISOString(),
      requestReference: reservation.request.id,
      institutionName: reservation.institutionName,
      patientGroup,
      crossmatch: latest
        ? {
            id: latest.id,
            result: latest.result === "incompatible" ? "incompatible" : "compatible",
            method: latest.method,
            performedById: latest.performedBy,
            reviewed: latest.reviewDecision === "confirmed" && Boolean(latest.reviewedAt),
          }
        : null,
    };
  });
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "-").replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return character;
    }
  });
}

export async function renderRequestForm(input: {
  actor: User;
  requestId: string;
  requestTraceId?: string;
}) {
  const [row] = await db
    .select({
      request: bloodRequests,
      patient: patients,
      institutionName: institutions.name,
      doctorEmail: users.email,
      doctorLicense: users.professionalLicenseNo,
    })
    .from(bloodRequests)
    .innerJoin(patients, eq(patients.id, bloodRequests.patientId))
    .innerJoin(institutions, eq(institutions.id, bloodRequests.institutionId))
    .innerJoin(users, eq(users.id, bloodRequests.requestedBy))
    .where(
      and(
        eq(bloodRequests.id, input.requestId),
        eq(bloodRequests.institutionId, input.actor.institutionId),
      ),
    )
    .limit(1);
  if (!row) throw new FulfillmentError("REQUEST_NOT_FOUND");
  const patient = {
    fullName: decryptPatientField(row.patient.fullNameEnc, "full_name", row.patient.keyVer),
    nationalId: decryptPatientField(row.patient.nationalIdEnc, "national_id", row.patient.keyVer),
    address: row.patient.addressEnc
      ? decryptPatientField(row.patient.addressEnc, "address", row.patient.keyVer)
      : "-",
  };
  const request = row.request;
  const formNo = `REQ-${request.id}`;
  const issuedAt = new Date().toISOString();
  const document = {
    title: "Blood request",
    number: formNo,
    issuedAt,
    sections: [
      {
        heading: "Request details",
        rows: [
          { label: "Institution", value: row.institutionName },
          { label: "Patient", value: patient.fullName },
          { label: "National ID", value: patient.nationalId },
          { label: "Address", value: patient.address },
          { label: "Doctor", value: row.doctorEmail },
          { label: "License", value: row.doctorLicense ?? "-" },
          { label: "Component", value: request.component },
          { label: "Blood group", value: `${request.abo ?? ""}${request.rh === "positive" ? "+" : request.rh === "negative" ? "-" : ""}` },
          { label: "Quantity", value: String(request.qtyrequestedRequested) },
          { label: "Priority", value: request.priority },
          { label: "Patient Hb (g/dL)", value: request.patientHbGdl ? String(request.patientHbGdl) : "-" },
          { label: "Indication", value: request.indication ?? "-" },
          { label: "Required by", value: request.requiredBy.toISOString() },
        ],
      },
    ],
    signatures: ["Doctor signature", "Administration stamp"],
  };
  const serialized = JSON.stringify(document);
  const contentHash = crypto.createHash("sha256").update(serialized).digest("hex");
  await db.insert(formIssuances).values({
    formType: "request",
    formNo,
    entityType: "blood_request",
    entityId: request.id,
    generatedBy: input.actor.id,
    contentHash,
  });
  await db.insert(auditEvents).values(
    audit(input.actor, input.requestTraceId, "request_form_print", "blood_request", request.id, {
      formNo,
      contentHash,
    }),
  );
  return document;
}

