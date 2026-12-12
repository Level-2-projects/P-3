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
      qtyOffered: offers.qtyOffered,
      holdUntil: offers.holdUntil,
      fulfillmentDeadline: offers.fulfillmentDeadline,
      requestId: bloodRequests.id,
      componentType: bloodRequests.componentType,
      abo: bloodRequests.abo,
      rh: bloodRequests.rh,
      qtyRequested: bloodRequests.qtyRequested,
      qtyApproved: bloodRequests.qtyApproved,
      priority: bloodRequests.priority,
      requiredBy: bloodRequests.requiredBy,
      centerName: bloodCenters.name,
    })
    .from(offers)
    .innerJoin(bloodRequests, eq(bloodRequests.id, offers.requestId))
    .innerJoin(bloodCenters, eq(bloodCenters.id, offers.centerId))
    .where(and(...conditions))
    .orderBy(desc(offers.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const items = hasMore ? rows.slice(0, query.limit) : rows;
  return {
    items,
    nextCursor: hasMore ? items[items.length - 1]?.offerId ?? null : null,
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
      offer.qtyOffered > request.qtyRequested - (request.qtyApproved ?? 0) ||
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

    const qtyApproved = (request.qtyApproved ?? 0) + offer.qtyOffered;
    const isCovered = qtyApproved >= request.qtyRequested;
    await tx
      .update(bloodRequests)
      .set({
        qtyApproved: Math.min(qtyApproved, request.qtyRequested),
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
          eq(patientSamples.id, input.data.patientSampleId),
          eq(patientSamples.offerId, reservation.offer.id),
          eq(patientSamples.status, "typed"),
        ),
      )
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
      const { componentType, abo, rh } = row.unit;
      if (!componentType || !abo || !rh) {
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
            eq(bloodUnits.componentType, componentType),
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
          const qtyApproved = Math.max(0, (request.qtyApproved ?? 0) - row.offer.qtyOffered);
          await tx.update(bloodRequests).set({
            qtyApproved,
            status: qtyApproved >= request.qtyRequested ? "Covered" : "Open",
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
      unit: bloodUnits,
      sample: patientSamples,
    })
    .from(reservationItems)
    .innerJoin(offers, eq(offers.id, reservationItems.offerId))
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

  return reservations.map((reservation) => ({
    ...reservation,
    crossmatches: recordsByReservation.get(reservation.reservationItem.id) ?? [],
  }));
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
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Blood request ${escapeHtml(formNo)}</title><style>body{font:16px sans-serif;margin:32px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #333;padding:8px}.signature{margin-top:48px;display:flex;justify-content:space-between}@media print{button{display:none}}</style></head><body><button onclick="window.print()">Print</button><h1>Blood request</h1><p>Form: ${escapeHtml(formNo)}</p><table><tr><th>Institution</th><td>${escapeHtml(row.institutionName)}</td></tr><tr><th>Patient</th><td>${escapeHtml(patient.fullName)}</td></tr><tr><th>National ID</th><td>${escapeHtml(patient.nationalId)}</td></tr><tr><th>Address</th><td>${escapeHtml(patient.address)}</td></tr>  <tr><th>Doctor</th><td>${escapeHtml(row.doctorEmail)}</td></tr><tr><th>License</th><td>${escapeHtml(row.doctorLicense)}</td></tr><tr><th>Component</th><td>${escapeHtml(request.componentType)}</td></tr><tr><th>Blood group</th><td>${escapeHtml(`${request.abo ?? ""}${request.rh === "positive" ? "+" : request.rh === "negative" ? "-" : ""}`)}</td></tr><tr><th>Quantity</th><td>${escapeHtml(request.qtyRequested)}</td></tr><tr><th>Priority</th><td>${escapeHtml(request.priority)}</td></tr><tr><th>Patient Hb (g/dL)</th><td>${escapeHtml(request.patientHbGdl)}</td></tr><tr><th>Indication</th><td>${escapeHtml(request.indication)}</td></tr><tr><th>Required by</th><td>${escapeHtml(request.requiredBy.toISOString())}</td></tr></table><div class="signature"><div>Doctor signature: __________________</div><div>Administration stamp: __________________</div></div></body></html>`;
  const contentHash = crypto.createHash("sha256").update(html).digest("hex");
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
  return html;
}

