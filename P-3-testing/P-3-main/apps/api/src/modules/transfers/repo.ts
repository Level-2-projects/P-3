import crypto from "node:crypto";
import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";
import { createCipheriv, randomBytes } from "node:crypto";
import { db } from "../../core/DB_connection.js";
import { decryptPatientField } from "../../core/security/patient-data.js";
import { auditEvents } from "../../core/db/schema/1-core/audit-events.js";
import { idempotencyKeys } from "../../core/db/schema/1-core/idempotency-keys.js";
import { bloodCenters } from "../../core/db/schema/1-core/blood-centers.js";
import type { User } from "../../core/db/schema/1-core/users.js";
import { bloodUnits } from "../../core/db/schema/4-units/blood-units.js";
import { donations } from "../../core/db/schema/3-donors/donations.js";
import { visits } from "../../core/db/schema/3-donors/visits.js";
import { reservationItems } from "../../core/db/schema/6-reservations and storage/reservation_items.js";
import { bloodRequests } from "../../core/db/schema/7-requests/blood_requests.js";
import { offers } from "../../core/db/schema/7-requests/offers.js";
import { patients } from "../../core/db/schema/7-requests/patients.js";
import { crossmatchRecords } from "../../core/db/schema/8-fulfillment/crossmatch-records.js";
import { formIssuances } from "../../core/db/schema/8-fulfillment/form-issuances.js";
import { handovers } from "../../core/db/schema/8-fulfillment/handovers.js";
import { patientSamples } from "../../core/db/schema/8-fulfillment/patient-samples.js";
import { transferItems } from "../../core/db/schema/8-fulfillment/transfer-items.js";
import { transfers } from "../../core/db/schema/8-fulfillment/transfers.js";
import { TransferError } from "./errors.js";
import type {
  HandoverInput,
  ReceiveInput,
  RecallInput,
  ReturnInput,
} from "./schema.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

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

async function transitionUnit(
  tx: Tx,
  input: {
    unitId: string;
    toStatus: string;
    actor: User;
    reasonCode: string;
    version: number;
  },
) {
  await tx.execute(sql`
    SELECT public.transition_unit(
      ${input.unitId}::uuid,
      ${input.toStatus}::public.unit_status,
      ${input.actor.id}::uuid,
      ${input.reasonCode}::text,
      ${input.version}::integer
    )
  `);
}

async function getOfferForCenter(
  tx: Tx,
  offerId: string,
  centerId: string,
) {
  const [offer] = await tx
    .select()
    .from(offers)
    .where(and(eq(offers.id, offerId), eq(offers.centerId, centerId)))
    .for("update")
    .limit(1);
  if (!offer) throw new TransferError("OFFER_NOT_FOUND");
  return offer;
}

export async function issueOffer(input: {
  actor: User;
  offerId: string;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) throw new TransferError("CENTER_NOT_ASSIGNED");

  return db.transaction(async (tx) => {
    const offer = await getOfferForCenter(tx, input.offerId, centerId);
    if (
      offer.status !== "approved" ||
      !offer.fulfillmentDeadline ||
      offer.fulfillmentDeadline <= new Date()
    ) {
      throw new TransferError("OFFER_STATE_CONFLICT");
    }

    const [request] = await tx
      .select()
      .from(bloodRequests)
      .where(eq(bloodRequests.id, offer.requestId))
      .for("update")
      .limit(1);
    if (!request) throw new TransferError("REQUEST_NOT_FOUND");
    if (
      request.paperAuthorization !== "verified" ||
      ["Cancelled", "CancelRequested", "Completed", "Unfulfilled"].includes(
        request.status,
      )
    ) {
      throw new TransferError("ISSUE_REQUIREMENTS_NOT_MET");
    }

    const reservations = await tx
      .select({ item: reservationItems, unit: bloodUnits })
      .from(reservationItems)
      .innerJoin(bloodUnits, eq(bloodUnits.id, reservationItems.unitId))
      .where(
        and(
          eq(reservationItems.offerId, offer.id),
          eq(reservationItems.active, true),
        ),
      )
      .for("update");
    if (
      reservations.length === 0 ||
      reservations.length !== offer.qtyrequestedOffered
    ) {
      throw new TransferError("ISSUE_REQUIREMENTS_NOT_MET");
    }
    const now = new Date();
    if (
      reservations.some(
        ({ unit }) =>
          unit.status !== "reserved" ||
          unit.expiryAt <= now ||
          unit.expiryException,
      )
    ) {
      throw new TransferError("ISSUE_REQUIREMENTS_NOT_MET");
    }

    const [sample] = await tx
      .select({ id: patientSamples.id })
      .from(patientSamples)
      .where(
        and(
          eq(patientSamples.offerId, offer.id),
          eq(patientSamples.status, "typed"),
          eq(patientSamples.labelVerified, true),
          isNotNull(patientSamples.typingReviewedAt),
          isNotNull(patientSamples.reviewedBy),
        ),
      )
      .limit(1);
    if (!sample) throw new TransferError("ISSUE_REQUIREMENTS_NOT_MET");

    for (const { item } of reservations) {
      const [crossmatch] = await tx
        .select({ id: crossmatchRecords.id })
        .from(crossmatchRecords)
        .innerJoin(
          patientSamples,
          eq(patientSamples.id, crossmatchRecords.patientSampleId),
        )
        .where(
          and(
            eq(crossmatchRecords.reservationItemId, item.id),
            eq(crossmatchRecords.result, "compatible"),
            eq(crossmatchRecords.reviewDecision, "confirmed"),
            isNotNull(crossmatchRecords.reviewedAt),
            isNotNull(crossmatchRecords.reviewedBy),
            eq(patientSamples.offerId, offer.id),
            eq(patientSamples.status, "typed"),
            eq(patientSamples.labelVerified, true),
          ),
        )
        .limit(1);
      if (!crossmatch) {
        throw new TransferError("ISSUE_REQUIREMENTS_NOT_MET");
      }
    }

    const [transfer] = await tx
      .insert(transfers)
      .values({
        offerId: offer.id,
        fromCenterId: centerId,
        toInstitutionId: request.institutionId,
        status: "issued",
      })
      .returning();
    if (!transfer) throw new Error("Failed to create transfer");

    const issuedItems: (typeof transferItems.$inferSelect)[] = [];
    for (const { item, unit } of reservations) {
      await transitionUnit(tx, {
        unitId: unit.id,
        toStatus: "issued",
        actor: input.actor,
        reasonCode: "offer_issued",
        version: unit.version,
      });
      const [transferItem] = await tx
        .insert(transferItems)
        .values({
          transferId: transfer.id,
          unitId: unit.id,
        })
        .returning();
      if (!transferItem) throw new Error("Failed to create transfer item");
      issuedItems.push(transferItem);
      await tx
        .update(reservationItems)
        .set({
          active: false,
          releasedAt: now,
          releaseReason: "issued",
        })
        .where(eq(reservationItems.id, item.id));
    }

    await tx
      .update(offers)
      .set({ status: "issued" })
      .where(eq(offers.id, offer.id));
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "offer_issue", "transfer", transfer.id, {
        offerId: offer.id,
        itemCount: reservations.length,
      }),
    );
    return { transfer, items: issuedItems, itemCount: issuedItems.length };
  });
}

export async function handoverOffer(input: {
  actor: User;
  offerId: string;
  data: HandoverInput;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) throw new TransferError("CENTER_NOT_ASSIGNED");

  return db.transaction(async (tx) => {
    const offer = await getOfferForCenter(tx, input.offerId, centerId);
    if (offer.status !== "issued") {
      throw new TransferError("OFFER_STATE_CONFLICT");
    }
    const [transfer] = await tx
      .select()
      .from(transfers)
      .where(eq(transfers.offerId, offer.id))
      .for("update")
      .limit(1);
    if (!transfer || transfer.status !== "issued") {
      throw new TransferError("TRANSFER_STATE_CONFLICT");
    }
    const [existing] = await tx
      .select({ id: handovers.id })
      .from(handovers)
      .where(eq(handovers.offerId, offer.id))
      .limit(1);
    if (existing) throw new TransferError("TRANSFER_STATE_CONFLICT");

    const [handover] = await tx
      .insert(handovers)
      .values({
        offerId: offer.id,
        handedOverBy: input.actor.id,
        receiverType: input.data.receiverType,
        receiverNameEnc: input.data.receiverName
          ? encryptReceiverName(input.data.receiverName)
          : null,
        idChecked: input.data.idChecked,
      })
      .returning();
    if (!handover) throw new Error("Failed to record handover");
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "transfer_handover", "handover", handover.id, {
        offerId: offer.id,
        receiverType: handover.receiverType,
        idChecked: handover.idChecked,
      }),
    );
    return handover;
  });
}

export async function dispatchOffer(input: {
  actor: User;
  offerId: string;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) throw new TransferError("CENTER_NOT_ASSIGNED");

  return db.transaction(async (tx) => {
    const offer = await getOfferForCenter(tx, input.offerId, centerId);
    if (offer.status !== "issued") {
      throw new TransferError("OFFER_STATE_CONFLICT");
    }
    const [transfer] = await tx
      .select()
      .from(transfers)
      .where(eq(transfers.offerId, offer.id))
      .for("update")
      .limit(1);
    if (!transfer || transfer.status !== "issued") {
      throw new TransferError("TRANSFER_STATE_CONFLICT");
    }
    const [handover] = await tx
      .select({ id: handovers.id })
      .from(handovers)
      .where(eq(handovers.offerId, offer.id))
      .limit(1);
    if (!handover) throw new TransferError("HANDOVER_REQUIRED");

    const items = await tx
      .select({ item: transferItems, unit: bloodUnits })
      .from(transferItems)
      .innerJoin(bloodUnits, eq(bloodUnits.id, transferItems.unitId))
      .where(eq(transferItems.transferId, transfer.id))
      .for("update");
    if (
      items.length === 0 ||
      items.some(({ unit }) => unit.status !== "issued")
    ) {
      throw new TransferError("TRANSFER_STATE_CONFLICT");
    }
    for (const { unit } of items) {
      await transitionUnit(tx, {
        unitId: unit.id,
        toStatus: "in_transit",
        actor: input.actor,
        reasonCode: "transfer_dispatched",
        version: unit.version,
      });
    }
    const now = new Date();
    const [updatedTransfer] = await tx
      .update(transfers)
      .set({ status: "dispatched", dispatchedAt: now })
      .where(eq(transfers.id, transfer.id))
      .returning();
    await tx
      .update(transferItems)
      .set({ dispatchedCondition: "ok" })
      .where(eq(transferItems.transferId, transfer.id));
    await tx
      .update(offers)
      .set({ status: "dispatched" })
      .where(eq(offers.id, offer.id));
    await tx
      .update(bloodRequests)
      .set({ status: "InFulfilment" })
      .where(eq(bloodRequests.id, offer.requestId));
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "transfer_dispatch", "transfer", transfer.id, {
        offerId: offer.id,
        itemCount: items.length,
      }),
    );
    return updatedTransfer;
  });
}

async function getTransferItem(tx: Tx, transferItemId: string) {
  const [row] = await tx
    .select({
      item: transferItems,
      transfer: transfers,
      offer: offers,
      request: bloodRequests,
      unit: bloodUnits,
    })
    .from(transferItems)
    .innerJoin(transfers, eq(transfers.id, transferItems.transferId))
    .innerJoin(offers, eq(offers.id, transfers.offerId))
    .innerJoin(bloodRequests, eq(bloodRequests.id, offers.requestId))
    .innerJoin(bloodUnits, eq(bloodUnits.id, transferItems.unitId))
    .where(eq(transferItems.id, transferItemId))
    .for("update")
    .limit(1);
  if (!row) throw new TransferError("TRANSFER_ITEM_NOT_FOUND");
  return row;
}

async function updateTransferCompletion(tx: Tx, transferId: string, offerId: string) {
  const rows = await tx
    .select({
      receivedAt: transferItems.receivedAt,
      receivedCondition: transferItems.receivedCondition,
    })
    .from(transferItems)
    .where(eq(transferItems.transferId, transferId));
  const allSettled = rows.length > 0 && rows.every((row) => row.receivedAt !== null);
  if (!allSettled) return;
  const hasReturn = rows.some((row) => row.receivedCondition !== "ok");
  const finalStatus = hasReturn ? "returned" : "received";
  await tx
    .update(transfers)
    .set({ status: finalStatus, receivedAt: new Date() })
    .where(eq(transfers.id, transferId));
  await tx.update(offers).set({ status: finalStatus }).where(eq(offers.id, offerId));
}

async function recomputeRequestReceiptState(tx: Tx, requestId: string) {
  const [request] = await tx
    .select()
    .from(bloodRequests)
    .where(eq(bloodRequests.id, requestId))
    .for("update")
    .limit(1);
  if (!request) return;
  const rows = await tx
    .select({
      condition: transferItems.receivedCondition,
      transferStatus: transfers.status,
    })
    .from(transferItems)
    .innerJoin(transfers, eq(transfers.id, transferItems.transferId))
    .innerJoin(offers, eq(offers.id, transfers.offerId))
    .where(eq(offers.requestId, requestId));
  const received = rows.filter((row) => row.condition === "ok").length;
  const approved = request.qtyrequestedApproved ?? request.qtyrequestedRequested;
  const outstanding = rows.some((row) =>
    ["issued", "dispatched"].includes(row.transferStatus),
  );
  const status =
    request.status === "CancelRequested"
      ? outstanding
        ? "CancelRequested"
        : "Cancelled"
      : received >= request.qtyrequestedRequested
        ? "Completed"
        : outstanding
          ? "InFulfilment"
          : received > 0
            ? "PartiallyCompleted"
            : approved >= request.qtyrequestedRequested
              ? "Covered"
              : "Open";
  await tx
    .update(bloodRequests)
    .set({
      qtyrequestedReceived: received,
      status,
      cancelledAt:
        status === "Cancelled" ? (request.cancelledAt ?? new Date()) : null,
    })
    .where(eq(bloodRequests.id, requestId));
}

async function reduceApprovedQuantity(tx: Tx, requestId: string) {
  const [request] = await tx
    .select()
    .from(bloodRequests)
    .where(eq(bloodRequests.id, requestId))
    .for("update")
    .limit(1);
  if (!request) return;
  await tx
    .update(bloodRequests)
    .set({ qtyrequestedApproved: Math.max(0, (request.qtyrequestedApproved ?? 0) - 1) })
    .where(eq(bloodRequests.id, requestId));
}

export async function receiveTransferItem(input: {
  actor: User;
  transferItemId: string;
  data: ReceiveInput;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const row = await getTransferItem(tx, input.transferItemId);
    if (row.transfer.toInstitutionId !== input.actor.institutionId) {
      throw new TransferError("INSTITUTION_SCOPE_DENIED");
    }
    if (
      row.transfer.status !== "dispatched" ||
      row.item.receivedAt ||
      row.unit.status !== "in_transit"
    ) {
      throw new TransferError("TRANSFER_ITEM_STATE_CONFLICT");
    }
    const successfulReceipt = input.data.receivedCondition === "ok";
    await transitionUnit(tx, {
      unitId: row.unit.id,
      toStatus: successfulReceipt ? "received" : "returned",
      actor: input.actor,
      reasonCode: successfulReceipt ? "transfer_received" : "receipt_discrepancy",
      version: row.unit.version,
    });
    const now = new Date();
    const [updated] = await tx
      .update(transferItems)
      .set({
        receivedCondition: input.data.receivedCondition,
        receivedAt: now,
        discrepancyReason: input.data.discrepancyReason,
      })
      .where(eq(transferItems.id, row.item.id))
      .returning();
    if (!successfulReceipt) await reduceApprovedQuantity(tx, row.request.id);
    await updateTransferCompletion(tx, row.transfer.id, row.offer.id);
    await recomputeRequestReceiptState(tx, row.request.id);
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "transfer_receive", "transfer_item", row.item.id, {
        unitId: row.unit.id,
        condition: input.data.receivedCondition,
        discrepancyReason: input.data.discrepancyReason,
      }),
    );
    return updated;
  });
}

export async function returnTransferItem(input: {
  actor: User;
  transferItemId: string;
  data: ReturnInput;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const row = await getTransferItem(tx, input.transferItemId);
    const senderScope =
      input.actor.role === "blood_bank_manager" &&
      row.transfer.fromCenterId === input.actor.centerId;
    const receiverScope =
      input.actor.role === "treating_doctor" &&
      row.transfer.toInstitutionId === input.actor.institutionId;
    const allowedScope =
      row.unit.status === "issued"
        ? senderScope
        : row.unit.status === "in_transit"
          ? senderScope || receiverScope
          : false;
    if (!allowedScope) {
      throw new TransferError(
        input.actor.role === "treating_doctor"
          ? "INSTITUTION_SCOPE_DENIED"
          : "CENTER_SCOPE_DENIED",
      );
    }
    if (
      row.item.receivedAt ||
      !(
        (row.transfer.status === "issued" && row.unit.status === "issued") ||
        (row.transfer.status === "dispatched" &&
          row.unit.status === "in_transit")
      )
    ) {
      throw new TransferError("TRANSFER_ITEM_STATE_CONFLICT");
    }
    await transitionUnit(tx, {
      unitId: row.unit.id,
      toStatus: "returned",
      actor: input.actor,
      reasonCode: input.data.reasonCode,
      version: row.unit.version,
    });
    const now = new Date();
    const [updated] = await tx
      .update(transferItems)
      .set({
        receivedCondition: "returned",
        receivedAt: now,
        discrepancyReason: input.data.note
          ? `${input.data.reasonCode}: ${input.data.note}`
          : input.data.reasonCode,
      })
      .where(eq(transferItems.id, row.item.id))
      .returning();
    await reduceApprovedQuantity(tx, row.request.id);
    await updateTransferCompletion(tx, row.transfer.id, row.offer.id);
    await recomputeRequestReceiptState(tx, row.request.id);
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "transfer_return", "transfer_item", row.item.id, {
        unitId: row.unit.id,
        reasonCode: input.data.reasonCode,
        note: input.data.note,
      }),
    );
    return updated;
  });
}

async function claimIdempotency(
  tx: Tx,
  input: {
    actor: User;
    endpoint: string;
    key: string;
    requestHash: string;
  },
) {
  const [claimed] = await tx
    .insert(idempotencyKeys)
    .values({
      key: input.key,
      userId: input.actor.id,
      endpoint: input.endpoint,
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
  if (claimed) return { id: claimed.id, response: null as Record<string, unknown> | null };

  const [existing] = await tx
    .select()
    .from(idempotencyKeys)
    .where(
      and(
        eq(idempotencyKeys.userId, input.actor.id),
        eq(idempotencyKeys.endpoint, input.endpoint),
        eq(idempotencyKeys.key, input.key),
      ),
    )
    .for("update")
    .limit(1);
  if (!existing) throw new Error("Idempotency record disappeared after conflict");
  if (existing.requestHash !== input.requestHash) {
    throw new TransferError("IDEMPOTENCY_KEY_REUSED");
  }
  return { id: existing.id, response: existing.response };
}

export async function recallDonation(input: {
  actor: User;
  donationId: string;
  data: RecallInput;
  idempotencyKey: string;
  requestId: string;
}) {
  const centerId = input.actor.centerId;
  if (!centerId) throw new TransferError("CENTER_NOT_ASSIGNED");
  const endpoint = `/donations/${input.donationId}/recall`;
  const requestHash = crypto
    .createHash("sha256")
    .update(JSON.stringify({ donationId: input.donationId, ...input.data }))
    .digest("hex");

  return db.transaction(async (tx) => {
    const idempotency = await claimIdempotency(tx, {
      actor: input.actor,
      endpoint,
      key: input.idempotencyKey,
      requestHash,
    });
    if (idempotency.response) return idempotency.response;

    const [donation] = await tx
      .select({ id: donations.id })
      .from(donations)
      .innerJoin(visits, eq(visits.id, donations.visitId))
      .where(
        and(eq(donations.id, input.donationId), eq(visits.centerId, centerId)),
      )
      .for("update")
      .limit(1);
    if (!donation) throw new TransferError("DONATION_NOT_FOUND");

    const allUnits = await tx
      .select()
      .from(bloodUnits)
      .where(eq(bloodUnits.donationId, donation.id))
      .orderBy(asc(bloodUnits.id))
      .for("update");
    const recallable = allUnits.filter((unit) =>
      ["released", "reserved"].includes(unit.status),
    );
    const skipped = allUnits
      .filter((unit) => !["released", "reserved"].includes(unit.status))
      .map((unit) => ({ id: unit.id, status: unit.status }));

    const targetIds = recallable.map((unit) => unit.id);
    const reservations =
      targetIds.length === 0
        ? []
        : await tx
            .select({ item: reservationItems, offer: offers })
            .from(reservationItems)
            .innerJoin(offers, eq(offers.id, reservationItems.offerId))
            .where(
              and(
                inArray(reservationItems.unitId, targetIds),
                eq(reservationItems.active, true),
              ),
            )
            .for("update");

    for (const unit of recallable) {
      await transitionUnit(tx, {
        unitId: unit.id,
        toStatus: "recalled",
        actor: input.actor,
        reasonCode: input.data.reasonCode,
        version: unit.version,
      });
    }

    const now = new Date();
    const removedByOffer = new Map<string, { offer: typeof offers.$inferSelect; count: number }>();
    for (const { item, offer } of reservations) {
      await tx
        .update(reservationItems)
        .set({
          active: false,
          releasedAt: now,
          releaseReason: "donation_recall",
        })
        .where(eq(reservationItems.id, item.id));
      const existing = removedByOffer.get(offer.id);
      removedByOffer.set(offer.id, {
        offer,
        count: (existing?.count ?? 0) + 1,
      });
    }

    for (const [offerId, removed] of removedByOffer) {
      const remaining = await tx
        .select({ id: reservationItems.id })
        .from(reservationItems)
        .where(
          and(
            eq(reservationItems.offerId, offerId),
            eq(reservationItems.active, true),
          ),
        );
      const newQty = Math.min(removed.offer.qtyrequestedOffered, remaining.length);
      await tx
        .update(offers)
        .set({
          qtyrequestedOffered: newQty,
          status: newQty === 0 ? "failed" : removed.offer.status,
        })
        .where(eq(offers.id, offerId));

      if (
        removed.offer.status === "approved" ||
        ["sample_accepted", "matched"].includes(removed.offer.status)
      ) {
        const [request] = await tx
          .select()
          .from(bloodRequests)
          .where(eq(bloodRequests.id, removed.offer.requestId))
          .for("update")
          .limit(1);
        if (request) {
          const qtyrequestedApproved = Math.max(
            0,
            (request.qtyrequestedApproved ?? 0) - removed.count,
          );
          await tx
            .update(bloodRequests)
            .set({
              qtyrequestedApproved,
              status:
                ["Open", "Covered"].includes(request.status) &&
                qtyrequestedApproved < request.qtyrequestedRequested
                  ? "Open"
                  : request.status,
            })
            .where(eq(bloodRequests.id, request.id));
        }
      }
    }

    const result = {
      donationId: donation.id,
      recalledUnitIds: recallable.map((unit) => unit.id),
      skippedUnits: skipped,
    };
    await tx
      .update(idempotencyKeys)
      .set({ response: result })
      .where(eq(idempotencyKeys.id, idempotency.id));
    await tx.insert(auditEvents).values(
      audit(input.actor, input.requestId, "donation_recall", "donation", donation.id, {
        reasonCode: input.data.reasonCode,
        note: input.data.note,
        recalledCount: recallable.length,
        skippedCount: skipped.length,
      }),
    );
    return result;
  });
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "-").replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return character;
    }
  });
}

function documentHtml(title: string, formNo: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} ${escapeHtml(formNo)}</title><style>body{font:16px sans-serif;margin:32px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #333;padding:8px;text-align:left}.label{border:2px solid #222;display:inline-block;padding:16px;min-width:320px}@media print{button{display:none}}</style></head><body><button onclick="window.print()">Print</button><h1>${escapeHtml(title)}</h1><p>Form: ${escapeHtml(formNo)}</p>${body}</body></html>`;
}

async function recordFormIssuance(
  tx: Tx,
  input: {
    actor: User;
    requestId: string;
    formType: "receipt" | "label";
    formNo: string;
    entityType: string;
    entityId: string;
    content: string;
  },
) {
  const contentHash = crypto
    .createHash("sha256")
    .update(input.content, "utf8")
    .digest("hex");
  await tx.insert(formIssuances).values({
    formType: input.formType,
    formNo: input.formNo,
    entityType: input.entityType,
    entityId: input.entityId,
    generatedBy: input.actor.id,
    contentHash,
  });
  await tx.insert(auditEvents).values(
    audit(input.actor, input.requestId, "document_issue", input.entityType, input.entityId, {
      formType: input.formType,
      formNo: input.formNo,
      contentHash,
    }),
  );
}

export async function renderDocument(input: {
  actor: User;
  docType: "receipt" | "label";
  entityId: string;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    if (input.docType === "receipt") {
      const [row] = await tx
        .select({
          transfer: transfers,
          offer: offers,
          request: bloodRequests,
          patient: patients,
          centerName: bloodCenters.name,
        })
        .from(transfers)
        .innerJoin(offers, eq(offers.id, transfers.offerId))
        .innerJoin(bloodRequests, eq(bloodRequests.id, offers.requestId))
        .innerJoin(patients, eq(patients.id, bloodRequests.patientId))
        .innerJoin(bloodCenters, eq(bloodCenters.id, transfers.fromCenterId))
        .where(or(eq(transfers.id, input.entityId), eq(offers.id, input.entityId)))
        .limit(1);
      if (!row) throw new TransferError("TRANSFER_NOT_FOUND");
      if (
        row.transfer.fromCenterId !== input.actor.centerId &&
        row.transfer.toInstitutionId !== input.actor.institutionId
      ) {
        throw new TransferError(
          input.actor.centerId ? "INSTITUTION_SCOPE_DENIED" : "CENTER_SCOPE_DENIED",
        );
      }
      if (!["issued", "dispatched", "received"].includes(row.transfer.status)) {
        throw new TransferError("TRANSFER_STATE_CONFLICT");
      }
      const items = await tx
        .select({ unit: bloodUnits })
        .from(transferItems)
        .innerJoin(bloodUnits, eq(bloodUnits.id, transferItems.unitId))
        .where(eq(transferItems.transferId, row.transfer.id))
        .orderBy(asc(bloodUnits.unitNumber));
      if (items.length === 0) throw new TransferError("TRANSFER_STATE_CONFLICT");

      const patientName = decryptPatientField(
        row.patient.fullNameEnc,
        "full_name",
        row.patient.keyVer,
      );
      const itemRows = items
      const formNo = `RCPT-${row.transfer.id}`;
      const document = {
        title: "Blood issue receipt",
        number: formNo,
        issuedAt: new Date().toISOString(),
        sections: [
          {
            heading: "Receipt details",
            rows: [
              { label: "Blood center", value: row.centerName },
              { label: "Request number", value: row.request.id },
              { label: "Patient", value: patientName },
              { label: "Patient Hb (g/dL)", value: row.request.patientHbGdl ? String(row.request.patientHbGdl) : "-" },
              { label: "Case / indication", value: row.request.indication ?? "-" },
              { label: "Priority", value: row.request.priority },
            ],
          },
          {
            heading: "Issued units",
            rows: items.map(({ unit }) => ({
              label: unit.unitNumber,
              value: `${unit.component} · ${unit.abo ?? ""}${unit.rh === "positive" ? "+" : unit.rh === "negative" ? "-" : ""} · ${unit.expiryAt.toISOString()}`,
            })),
          },
        ],
        signatures: ["Receiver signature"],
      };
      const serialized = JSON.stringify(document);
      await recordFormIssuance(tx, {
        actor: input.actor,
        requestId: input.requestId,
        formType: "receipt",
        formNo,
        entityType: "transfer",
        entityId: row.transfer.id,
        content: serialized,
      });
      return document;
    }

    const [unit] = await tx
      .select()
      .from(bloodUnits)
      .where(eq(bloodUnits.id, input.entityId))
      .limit(1);
    if (!unit) throw new TransferError("UNIT_NOT_FOUND");
    let authorized = unit.centerId === input.actor.centerId;
    if (!authorized) {
      const [recipientTransfer] = await tx
        .select({ id: transfers.id })
        .from(transferItems)
        .innerJoin(transfers, eq(transfers.id, transferItems.transferId))
        .where(
          and(
            eq(transferItems.unitId, unit.id),
            eq(transfers.toInstitutionId, input.actor.institutionId),
          ),
        )
        .limit(1);
      authorized = Boolean(recipientTransfer);
    }
    if (!authorized) {
      throw new TransferError(
        input.actor.centerId ? "INSTITUTION_SCOPE_DENIED" : "CENTER_SCOPE_DENIED",
      );
    }

    const group = `${unit.abo ?? ""}${unit.rh === "positive" ? "+" : unit.rh === "negative" ? "-" : ""}`;
    const formNo = `LBL-${unit.id}`;
    const document = {
      title: "Blood unit label",
      number: formNo,
      issuedAt: new Date().toISOString(),
      sections: [
        {
          rows: [
            { label: "Unit", value: unit.unitNumber },
            { label: "Component", value: unit.component },
            { label: "Blood group", value: group },
            { label: "Expiry", value: unit.expiryAt.toISOString() },
            { label: "Label code", value: unit.labelCode ?? "-" },
          ],
        },
      ],
    };
    const serialized = JSON.stringify(document);
    await recordFormIssuance(tx, {
      actor: input.actor,
      requestId: input.requestId,
      formType: "label",
      formNo,
      entityType: "blood_unit",
      entityId: unit.id,
      content: serialized,
    });
    return document;
  });
}

function encryptReceiverName(value: string): string {
  const encodedKey = process.env.DATA_ENC_KEY;
  if (!encodedKey) throw new Error("DATA_ENC_KEY is required to store receiver names");
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32 || key.toString("base64") !== encodedKey) {
    throw new Error("DATA_ENC_KEY must be a base64-encoded 32-byte key");
  }
  const version = Number(process.env.DATA_ENC_KEY_VERSION ?? "1");
  if (!Number.isSafeInteger(version) || version < 1) {
    throw new Error("DATA_ENC_KEY_VERSION must be a positive integer");
  }
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(`bloodnet:handovers:receiver_name:key:${version}`));
  const ciphertext = Buffer.concat([
    cipher.update(value.trim(), "utf8"),
    cipher.final(),
  ]);
  return [
    "v1",
    String(version),
    nonce.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}
