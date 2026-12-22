import {
  and,
  asc,
  desc,
  eq,
  exists,
  gte,
  gt,
  inArray,
  isNull,
  lte,
  lt,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import {
  auditEvents,
  bloodCenters,
  bloodRequests,
  bloodUnits,
  centerLicenses,
  idempotencyKeys,
  offers,
  patients,
  reservationItems,
  requestTargets,
  transfers,
  transferItems,
  type User,
} from "../../core/db/schema/index.js";
import {
  InvalidRequestCursorError,
  OfferError,
} from "./errors.js";
import type {
  CreateOfferInput,
  InboxQuery,
  RequestListQuery,
} from "./schema.js";

export async function createRequestWithPatient(input: {
  institutionId: string;
  requestedBy: string;
  actor: User;
  requestTraceId: string;
  patient: {
    nationalIdEnc: string;
    nationalIdIdx: string;
    fullNameEnc: string;
    addressEnc: string | null;
    keyVer: number;
  };
  request: {
    component: string;
    abo: "A" | "B" | "AB" | "O";
    rh: "positive" | "negative";
    qtyrequestedRequested: number;
    priority: string;
    requiredBy: Date;
    patientHbGdl?: number;
    indication?: string;
  };
}) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(patients)
      .where(
        and(
          eq(patients.institutionId, input.institutionId),
          eq(patients.nationalIdIdx, input.patient.nationalIdIdx),
        ),
      )
      .limit(1);

    let patient = existing;

    if (!patient) {
      const [created] = await tx
        .insert(patients)
        .values({
          institutionId: input.institutionId,
          patientRef: crypto.randomUUID(),
          keyVer: input.patient.keyVer,
          fullNameEnc: input.patient.fullNameEnc,
          nationalIdEnc: input.patient.nationalIdEnc,
          nationalIdIdx: input.patient.nationalIdIdx,
          addressEnc: input.patient.addressEnc,
        })
        .returning();

      if (!created) {
        throw new Error("Failed to create patient");
      }
      patient = created;
    }

    const [request] = await tx
      .insert(bloodRequests)
      .values({
        institutionId: input.institutionId,
        requestedBy: input.requestedBy,
        patientId: patient.id,
        component: input.request.component,
        abo: input.request.abo,
        rh: input.request.rh,
        qtyrequestedRequested: input.request.qtyrequestedRequested,
        priority: input.request.priority,
        requiredBy: input.request.requiredBy,
        status: "Open",
        patientHbGdl: input.request.patientHbGdl,
        indication: input.request.indication,
      })
      .returning();

    if (!request) {
      throw new Error("Failed to create request");
    }

    const now = new Date();
    const holdUntil = new Date(now.getTime() + 60 * 60 * 1000);
    const eligibleCenters = await tx
      .selectDistinct({ centerId: bloodUnits.centerId })
      .from(bloodUnits)
      .innerJoin(bloodCenters, eq(bloodCenters.id, bloodUnits.centerId))
      .where(
        and(
          eq(bloodCenters.type, "storage"),
          eq(bloodCenters.status, "active"),
          eq(bloodUnits.component, input.request.component),
          eq(bloodUnits.abo, input.request.abo),
          eq(bloodUnits.rh, input.request.rh),
          eq(bloodUnits.status, "released"),
          eq(bloodUnits.expiryException, false),
          gt(bloodUnits.expiryAt, holdUntil),
          exists(
            tx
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
          exists(
            tx
              .select({ id: centerLicenses.id })
              .from(centerLicenses)
              .where(
                and(
                  eq(centerLicenses.centerId, bloodCenters.id),
                  eq(centerLicenses.activity, "issue"),
                  lte(centerLicenses.validFrom, now),
                  gte(centerLicenses.validTo, now),
                ),
              ),
          ),
          notExists(
            tx
              .select({ id: reservationItems.id })
              .from(reservationItems)
              .where(
                and(
                  eq(reservationItems.unitId, bloodUnits.id),
                  eq(reservationItems.active, true),
                ),
              ),
          ),
        ),
      )
      .orderBy(asc(bloodUnits.centerId));

    if (eligibleCenters.length > 0) {
      await tx.insert(requestTargets).values(
        eligibleCenters.map(({ centerId }) => ({
          requestId: request.id,
          centerId,
          roundNo: 1,
          notifiedAt: now,
        })),
      );
    }

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "request_create",
      entityType: "blood_request",
      entityId: request.id,
      outcome: "success",
      requestId: input.requestTraceId,
    });

    return request;
  });
}

function requestSummary<
  T extends {
    abo: string | null;
    rh: string | null;
    component: string;
    qtyrequestedRequested: number;
    createdAt: Date | null;
  },
>(row: T) {
  if (!row.createdAt) {
    throw new Error("Request is missing its creation audit event");
  }

  const {
    component,
    qtyrequestedRequested,
    abo,
    rh,
    createdAt,
    ...remaining
  } = row;
  return {
    ...remaining,
    bloodGroup: `${abo ?? ""}${rh === "positive" ? "+" : rh === "negative" ? "-" : ""}`,
    component: component,
    units: qtyrequestedRequested,
    createdAt: createdAt.toISOString(),
  };
}

export async function listRequestsByInstitution(
  institutionId: string,
  query: RequestListQuery,
) {
  const conditions = [eq(bloodRequests.institutionId, institutionId)];
  if (query.status) {
    conditions.push(eq(bloodRequests.status, query.status));
  }

  if (query.cursor) {
    const [cursorRequest] = await db
      .select({
        id: bloodRequests.id,
        requiredBy: bloodRequests.requiredBy,
      })
      .from(bloodRequests)
      .where(
        and(
          eq(bloodRequests.id, query.cursor),
          eq(bloodRequests.institutionId, institutionId),
        ),
      )
      .limit(1);

    if (!cursorRequest) {
      throw new InvalidRequestCursorError();
    }
    conditions.push(
      or(
        lt(bloodRequests.requiredBy, cursorRequest.requiredBy),
        and(
          eq(bloodRequests.requiredBy, cursorRequest.requiredBy),
          lt(bloodRequests.id, cursorRequest.id),
        ),
      )!,
    );
  }

  const rows = await db
    .select({
      id: bloodRequests.id,
      component: bloodRequests.component,
      abo: bloodRequests.abo,
      rh: bloodRequests.rh,
      qtyrequestedRequested: bloodRequests.qtyrequestedRequested,
      qtyrequestedApproved: bloodRequests.qtyrequestedApproved,
      qtyrequestedReceived: bloodRequests.qtyrequestedReceived,
      priority: bloodRequests.priority,
      status: bloodRequests.status,
      requiredBy: bloodRequests.requiredBy,
      createdAt: auditEvents.eventAt,
    })
    .from(bloodRequests)
    .leftJoin(
      auditEvents,
      and(
        eq(auditEvents.entityId, sql`${bloodRequests.id}::text`),
        eq(auditEvents.action, "request_create"),
      ),
    )
    .where(and(...conditions))
    .orderBy(desc(bloodRequests.requiredBy), desc(bloodRequests.id))
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  return {
    items: page.map(requestSummary),
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
  };
}

export async function listInboxRequestsForCenter(
  centerId: string,
  query: InboxQuery,
) {
  const conditions = [
    eq(requestTargets.centerId, centerId),
    isNull(requestTargets.respondedAt),
    eq(bloodRequests.status, "Open"),
  ];

  if (query.cursor) {
    const [cursorRequest] = await db
      .select({ id: bloodRequests.id, requiredBy: bloodRequests.requiredBy })
      .from(requestTargets)
      .innerJoin(
        bloodRequests,
        eq(requestTargets.requestId, bloodRequests.id),
      )
      .where(
        and(
          eq(requestTargets.centerId, centerId),
          eq(requestTargets.requestId, query.cursor),
        ),
      )
      .limit(1);

    if (!cursorRequest) {
      throw new InvalidRequestCursorError();
    }
    conditions.push(
      or(
        lt(bloodRequests.requiredBy, cursorRequest.requiredBy),
        and(
          eq(bloodRequests.requiredBy, cursorRequest.requiredBy),
          lt(bloodRequests.id, cursorRequest.id),
        ),
      )!,
    );
  }

  const rows = await db
    .select({
      id: bloodRequests.id,
      component: bloodRequests.component,
      abo: bloodRequests.abo,
      rh: bloodRequests.rh,
      qtyrequestedRequested: bloodRequests.qtyrequestedRequested,
      qtyrequestedApproved: bloodRequests.qtyrequestedApproved,
      qtyrequestedReceived: bloodRequests.qtyrequestedReceived,
      priority: bloodRequests.priority,
      status: bloodRequests.status,
      requiredBy: bloodRequests.requiredBy,
      roundNo: requestTargets.roundNo,
      notifiedAt: requestTargets.notifiedAt,
      createdAt: auditEvents.eventAt,
    })
    .from(requestTargets)
    .innerJoin(
      bloodRequests,
      eq(requestTargets.requestId, bloodRequests.id),
    )
    .leftJoin(
      auditEvents,
      and(
        eq(auditEvents.entityId, sql`${bloodRequests.id}::text`),
        eq(auditEvents.action, "request_create"),
      ),
    )
    .where(and(...conditions))
    .orderBy(desc(bloodRequests.requiredBy), desc(bloodRequests.id))
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  return {
    items: page.map(requestSummary),
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
  };
}

export async function createOfferForRequest(input: {
  requestId: string;
  centerId: string;
  actor: User;
  data: CreateOfferInput;
  idempotencyKey: string;
  requestHash: string;
  requestTraceId: string;
}): Promise<Record<string, unknown>> {
  const endpoint = `/requests/${input.requestId}/offers`;

  return db.transaction(async (tx) => {
    const [claimedKey] = await tx
      .insert(idempotencyKeys)
      .values({
        key: input.idempotencyKey,
        userId: input.actor.id,
        endpoint,
        requestHash: input.requestHash,
        response: {},
      })
      .onConflictDoNothing({
        target: [
          idempotencyKeys.userId,
          idempotencyKeys.endpoint,
          idempotencyKeys.key,
        ],
      })
      .returning({ id: idempotencyKeys.id });

    if (!claimedKey) {
      const [existingKey] = await tx
        .select()
        .from(idempotencyKeys)
        .where(
          and(
            eq(idempotencyKeys.userId, input.actor.id),
            eq(idempotencyKeys.endpoint, endpoint),
            eq(idempotencyKeys.key, input.idempotencyKey),
          ),
        )
        .for("update")
        .limit(1);

      if (!existingKey) {
        throw new Error("Idempotency record disappeared after conflict");
      }
      if (existingKey.requestHash !== input.requestHash) {
        throw new OfferError("IDEMPOTENCY_KEY_REUSED");
      }
      return existingKey.response;
    }

    const [target] = await tx
      .select({
        respondedAt: requestTargets.respondedAt,
      })
      .from(requestTargets)
      .where(
        and(
          eq(requestTargets.requestId, input.requestId),
          eq(requestTargets.centerId, input.centerId),
        ),
      )
      .for("update")
      .limit(1);

    if (!target) {
      throw new OfferError("REQUEST_NOT_FOUND");
    }
    if (target.respondedAt) {
      throw new OfferError("TARGET_ALREADY_RESPONDED");
    }

    const eligibilityTime = new Date();
    const [eligibleCenter] = await tx
      .select({ id: bloodCenters.id })
      .from(bloodCenters)
      .where(
        and(
          eq(bloodCenters.id, input.centerId),
          eq(bloodCenters.type, "storage"),
          eq(bloodCenters.status, "active"),
          exists(
            tx
              .select({ id: centerLicenses.id })
              .from(centerLicenses)
              .where(
                and(
                  eq(centerLicenses.centerId, bloodCenters.id),
                  eq(centerLicenses.activity, "store"),
                  lte(centerLicenses.validFrom, eligibilityTime),
                  gte(centerLicenses.validTo, eligibilityTime),
                ),
              ),
          ),
          exists(
            tx
              .select({ id: centerLicenses.id })
              .from(centerLicenses)
              .where(
                and(
                  eq(centerLicenses.centerId, bloodCenters.id),
                  eq(centerLicenses.activity, "issue"),
                  lte(centerLicenses.validFrom, eligibilityTime),
                  gte(centerLicenses.validTo, eligibilityTime),
                ),
              ),
          ),
        ),
      )
      .for("share")
      .limit(1);

    if (!eligibleCenter) {
      throw new OfferError("CENTER_NOT_ELIGIBLE");
    }

    const [bloodRequest] = await tx
      .select({
        id: bloodRequests.id,
        component: bloodRequests.component,
        abo: bloodRequests.abo,
        rh: bloodRequests.rh,
        qtyrequestedRequested: bloodRequests.qtyrequestedRequested,
        qtyrequestedApproved: bloodRequests.qtyrequestedApproved,
        status: bloodRequests.status,
      })
      .from(bloodRequests)
      .where(eq(bloodRequests.id, input.requestId))
      .for("update")
      .limit(1);

    if (!bloodRequest) {
      throw new OfferError("REQUEST_NOT_FOUND");
    }
    if (bloodRequest.status !== "Open") {
      throw new OfferError("REQUEST_NOT_OPEN");
    }

    const remainingQty =
      bloodRequest.qtyrequestedRequested - (bloodRequest.qtyrequestedApproved ?? 0);
    if (remainingQty <= 0) {
      throw new OfferError("REQUEST_NOT_OPEN");
    }

    const qtyrequestedOffered =
      input.data.decision === "decline"
        ? 0
        : input.data.decision === "partial"
          ? input.data.qtyrequestedOffered
          : remainingQty;

    if (qtyrequestedOffered > remainingQty) {
      throw new OfferError("INVALID_OFFER_QUANTITY");
    }

    const holdUntil =
      input.data.decision === "decline"
        ? null
        : new Date(Date.now() + 60 * 60 * 1000);
    let selectedUnits: Array<{ id: string; version: number }> = [];

    if (qtyrequestedOffered > 0) {
      if (!bloodRequest.abo || !bloodRequest.rh || !holdUntil) {
        throw new OfferError("REQUEST_NOT_OPEN");
      }

      selectedUnits = await tx
        .select({
          id: bloodUnits.id,
          version: bloodUnits.version,
        })
        .from(bloodUnits)
        .where(
          and(
            eq(bloodUnits.centerId, input.centerId),
            eq(bloodUnits.component, bloodRequest.component),
            eq(bloodUnits.abo, bloodRequest.abo),
            eq(bloodUnits.rh, bloodRequest.rh),
            eq(bloodUnits.status, "released"),
            gt(bloodUnits.expiryAt, holdUntil),
            eq(bloodUnits.expiryException, false),
            notExists(
              tx
                .select({ id: reservationItems.id })
                .from(reservationItems)
                .where(
                  and(
                    eq(reservationItems.unitId, bloodUnits.id),
                    eq(reservationItems.active, true),
                  ),
                ),
            ),
          ),
        )
        .orderBy(asc(bloodUnits.expiryAt), asc(bloodUnits.id))
        .limit(qtyrequestedOffered)
        .for("update", { skipLocked: true });

      if (selectedUnits.length < qtyrequestedOffered) {
        throw new OfferError("INSUFFICIENT_STOCK");
      }
    }

    const [offer] = await tx
      .insert(offers)
      .values({
        requestId: input.requestId,
        centerId: input.centerId,
        status: input.data.decision === "decline" ? "declined" : "offered",
        qtyrequestedOffered,
        holdUntil,
        respondedBy: input.actor.id,
      })
      .returning();

    if (!offer) {
      throw new Error("Failed to create offer");
    }

    for (const unit of selectedUnits) {
      await tx.execute(sql`
        SELECT public.transition_unit(
          ${unit.id}::uuid,
          'reserved'::public.unit_status,
          ${input.actor.id}::uuid,
          'offer_created'::text,
          ${unit.version}::integer
        )
      `);

      await tx.insert(reservationItems).values({
        offerId: offer.id,
        unitId: unit.id,
      });
    }

    const now = new Date();
    await tx
      .update(requestTargets)
      .set({ respondedAt: now })
      .where(
        and(
          eq(requestTargets.requestId, input.requestId),
          eq(requestTargets.centerId, input.centerId),
        ),
      );

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.centerId,
      action: "offer_create",
      entityType: "offer",
      entityId: offer.id,
      outcome: "success",
      requestId: input.requestTraceId,
      meta: {
        decision: input.data.decision,
        qtyrequestedOffered,
        reason: input.data.decision === "decline" ? input.data.reason : undefined,
      },
    });

    const result = { offer };
    await tx
      .update(idempotencyKeys)
      .set({ response: result })
      .where(eq(idempotencyKeys.id, claimedKey.id));

    return result;
  });
}


export async function getRequestById(requestId: string, institutionId: string) {
  const [request] = await db
    .select({
      id: bloodRequests.id,
      component: bloodRequests.component,
      abo: bloodRequests.abo,
      rh: bloodRequests.rh,
      qtyrequestedRequested: bloodRequests.qtyrequestedRequested,
      qtyrequestedApproved: bloodRequests.qtyrequestedApproved,
      qtyrequestedReceived: bloodRequests.qtyrequestedReceived,
      priority: bloodRequests.priority,
      status: bloodRequests.status,
      requiredBy: bloodRequests.requiredBy,
      createdAt: auditEvents.eventAt,
    })
    .from(bloodRequests)
    .leftJoin(
      auditEvents,
      and(
        eq(auditEvents.entityId, sql`${bloodRequests.id}::text`),
        eq(auditEvents.action, "request_create"),
      ),
    )
    .where(
      and(
        eq(bloodRequests.id, requestId),
        eq(bloodRequests.institutionId, institutionId),
      ),
    )
    .limit(1);

  if (!request) {
    return null;
  }

  const requestOffers = await db
    .select({
      id: offers.id,
      centerName: bloodCenters.name,
      status: offers.status,
      qtyrequestedOffered: offers.qtyrequestedOffered,
      distanceKm: offers.distanceKm,
      etaMinutes: offers.etaMinutes,
      etaIsEstimate: offers.etaIsEstimate,
      holdUntil: offers.holdUntil,
    })
    .from(offers)
    .innerJoin(bloodCenters, eq(bloodCenters.id, offers.centerId))
    .where(eq(offers.requestId, requestId));

  return {
    ...requestSummary(request),
    qtyrequestedApproved: request.qtyrequestedApproved,
    qtyrequestedReceived: request.qtyrequestedReceived,
    offers: requestOffers,
  };
}

export async function cancelRequest(input: {
  requestId: string;
  institutionId: string;
  actor: User;
  requestTraceId: string;
}) {
  return db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(bloodRequests)
      .where(
        and(
          eq(bloodRequests.id, input.requestId),
          eq(bloodRequests.institutionId, input.institutionId),
        ),
      )
      .for("update")
      .limit(1);

    if (!request) {
      return null;
    }

    if (
      request.status === "Cancelled" ||
      request.status === "CancelRequested" ||
      request.status === "Completed"
    ) {
      return request;
    }

    const items = await tx
      .select({ item: reservationItems, unit: bloodUnits })
      .from(reservationItems)
      .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
      .innerJoin(offers, eq(offers.id, reservationItems.offerId))
      .where(
        and(
          eq(offers.requestId, request.id),
          eq(reservationItems.active, true),
        ),
      )
      .for("update");

    const transfersForRequest = await tx
      .select({
        item: transferItems,
        transfer: transfers,
        offer: offers,
        unit: bloodUnits,
      })
      .from(transferItems)
      .innerJoin(transfers, eq(transfers.id, transferItems.transferId))
      .innerJoin(offers, eq(offers.id, transfers.offerId))
      .innerJoin(bloodUnits, eq(bloodUnits.id, transferItems.unitId))
      .where(eq(offers.requestId, request.id))
      .for("update");
    const hasDispatched = transfersForRequest.some(
      ({ transfer, unit }) =>
        transfer.dispatchedAt !== null ||
        unit.status === "in_transit" ||
        unit.status === "received",
    );
    const now = new Date();

    for (const { item, transfer, offer, unit } of transfersForRequest) {
      if (unit.status !== "issued" || transfer.dispatchedAt !== null) continue;
      await tx.execute(sql`
        SELECT public.transition_unit(
          ${unit.id}::uuid,
          'returned'::public.unit_status,
          ${input.actor.id}::uuid,
          'request_cancelled_before_dispatch'::text,
          ${unit.version}::integer
        )
      `);
      await tx
        .update(transferItems)
        .set({
          receivedCondition: "returned",
          receivedAt: now,
          discrepancyReason: "request_cancelled_before_dispatch",
        })
        .where(eq(transferItems.id, item.id));
      await tx
        .update(transfers)
        .set({ status: "returned", receivedAt: now })
        .where(eq(transfers.id, transfer.id));
      await tx
        .update(offers)
        .set({ status: "returned" })
        .where(eq(offers.id, offer.id));
    }

    for (const { item, unit } of items) {
      if (unit.status === "reserved") {
        await tx.execute(sql`
          SELECT public.transition_unit(
            ${unit.id}::uuid,
            'released'::public.unit_status,
            ${input.actor.id}::uuid,
            'request_cancelled'::text,
            ${unit.version}::integer
          )
        `);
      }
      await tx
        .update(reservationItems)
        .set({
          active: false,
          releasedAt: now,
          releaseReason: "request_cancelled",
        })
        .where(eq(reservationItems.id, item.id));
    }

    await tx
      .update(offers)
      .set({ status: "released" })
      .where(
        and(
          eq(offers.requestId, request.id),
          inArray(offers.status, [
            "offered",
            "approved",
            "sample_accepted",
            "matched",
          ]),
        ),
      );

    const outstandingTransfer = transfersForRequest.some(
      ({ item }) => item.receivedAt === null,
    );
    const nextStatus =
      hasDispatched && outstandingTransfer ? "CancelRequested" : "Cancelled";

    const [updatedRequest] = await tx
      .update(bloodRequests)
      .set({
        status: nextStatus,
        cancelledAt: nextStatus === "Cancelled" ? now : null,
        qtyrequestedApproved:
          nextStatus === "Cancelled" ? 0 : request.qtyrequestedApproved,
      })
      .where(eq(bloodRequests.id, request.id))
      .returning();

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "request_cancel",
      entityType: "blood_request",
      entityId: request.id,
      outcome: "success",
      requestId: input.requestTraceId,
      meta: {
        status: nextStatus,
        dispatched: hasDispatched,
        transferItems: transfersForRequest.length,
      },
    });

    return updatedRequest ?? null;
  });
}


export async function lookupPatientByNationalId(input: {
  actor: User;
  nationalIdIdx: string;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const [patient] = await tx
      .select({
        fullNameEnc: patients.fullNameEnc,
        nationalIdEnc: patients.nationalIdEnc,
        addressEnc: patients.addressEnc,
        keyVer: patients.keyVer,
      })
      .from(patients)
      .where(
        and(
          eq(patients.institutionId, input.actor.institutionId),
          eq(patients.nationalIdIdx, input.nationalIdIdx),
        ),
      )
      .limit(1);

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "patient_lookup",
      entityType: "patient",
      entityId: null,
      outcome: "success",
      requestId: input.requestId,
      meta: { found: Boolean(patient) },
    });

    return patient ?? null;
  });
}