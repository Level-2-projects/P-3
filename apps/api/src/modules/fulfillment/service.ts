import type { User } from "../../core/db/schema/1-core/users.js";
import * as repo from "./repo.js";
import type {
  CrossmatchInput,
  CrossmatchReviewInput,
  OfferListQuery,
  PaperVerificationInput,
  PatientSampleInput,
  TypingInput,
  TypingReviewInput,
} from "./schema.js";

export async function listOffers(actor: User, query: OfferListQuery) {
  return repo.listOffers(actor, query);
}

export async function approveOffer(input: {
  actor: User;
  offerId: string;
  requestId?: string;
}) {
  return repo.approveOffer(input);
}

export async function verifyPaper(input: {
  actor: User;
  offerId: string;
  data: PaperVerificationInput;
  requestId?: string;
}) {
  return repo.verifyPaper(input);
}

export async function receivePatientSample(input: {
  actor: User;
  offerId: string;
  data: PatientSampleInput;
  requestId?: string;
}) {
  return repo.receivePatientSample(input);
}

export async function getPatientIdentity(input: {
  actor: User;
  offerId: string;
  requestId?: string;
}) {
  return repo.getPatientIdentity(input);
}

export async function recordTyping(input: {
  actor: User;
  sampleId: string;
  data: TypingInput;
  requestId?: string;
}) {
  return repo.recordTyping(input);
}

export async function reviewTyping(input: {
  actor: User;
  sampleId: string;
  data: TypingReviewInput;
  requestId?: string;
}) {
  return repo.reviewTyping(input);
}

export async function recordCrossmatch(input: {
  actor: User;
  reservationId: string;
  data: CrossmatchInput;
  requestId?: string;
}) {
  return repo.recordCrossmatch(input);
}

export async function reviewCrossmatch(input: {
  actor: User;
  crossmatchId: string;
  data: CrossmatchReviewInput;
  requestId?: string;
}) {
  return repo.reviewCrossmatch(input);
}

export async function listCrossmatches(actor: User) {
  return repo.listCrossmatches(actor);
}

export async function renderRequestForm(input: {
  actor: User;
  requestId: string;
  requestTraceId?: string;
}) {
  return repo.renderRequestForm(input);
}
