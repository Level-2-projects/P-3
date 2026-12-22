import type { User } from "../../core/db/schema/1-core/users.js";
import { TransferError } from "./errors.js";
import * as repo from "./repo.js";
import type {
  HandoverInput,
  ReceiveInput,
  RecallInput,
  ReturnInput,
} from "./schema.js";

function requireCenter(actor: User): string {
  if (!actor.centerId) {
    throw new TransferError("CENTER_NOT_ASSIGNED");
  }
  return actor.centerId;
}

export function issueOffer(input: {
  actor: User;
  offerId: string;
  requestId: string;
}) {
  requireCenter(input.actor);
  return repo.issueOffer(input);
}

export function dispatchOffer(input: {
  actor: User;
  offerId: string;
  requestId: string;
}) {
  requireCenter(input.actor);
  return repo.dispatchOffer(input);
}

export function handoverOffer(input: {
  actor: User;
  offerId: string;
  data: HandoverInput;
  requestId: string;
}) {
  requireCenter(input.actor);
  return repo.handoverOffer(input);
}

export function receiveTransferItem(input: {
  actor: User;
  transferItemId: string;
  data: ReceiveInput;
  requestId: string;
}) {
  return repo.receiveTransferItem(input);
}

export function returnTransferItem(input: {
  actor: User;
  transferItemId: string;
  data: ReturnInput;
  requestId: string;
}) {
  return repo.returnTransferItem(input);
}

export function recallDonation(input: {
  actor: User;
  donationId: string;
  data: RecallInput;
  idempotencyKey: string;
  requestId: string;
}) {
  requireCenter(input.actor);
  return repo.recallDonation(input);
}

export function renderDocument(input: {
  actor: User;
  docType: "receipt" | "label";
  entityId: string;
  requestId: string;
}) {
  return repo.renderDocument(input);
}
