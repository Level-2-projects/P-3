import type { User } from "../../core/db/schema/index.js";
import { LabError } from "./errors.js";
import * as repo from "./repo.js";
import type {
  LabResultInput,
  LabResultReviewInput,
  ReleaseApprovalInput,
  UnitDecisionInput,
} from "./schema.js";

function requireCenterId(actor: User): string {
  if (!actor.centerId) {
    throw new LabError("CENTER_NOT_ASSIGNED");
  }
  return actor.centerId;
}

export async function recordLabResult(input: {
  actor: User;
  unitId: string;
  data: LabResultInput;
  requestId: string;
}) {
  return repo.recordLabResult(input);
}

export async function reviewLabResult(input: {
  actor: User;
  resultId: string;
  data: LabResultReviewInput;
  requestId: string;
}) {
  return repo.reviewLabResult(input);
}

export async function listLabUnits(actor: User) {
  return repo.listLabUnits(requireCenterId(actor));
}

export async function listTypingUnits(actor: User) {
  return repo.listTypingUnits(requireCenterId(actor));
}

export async function approveAndReleaseUnit(input: {
  actor: User;
  unitId: string;
  data: ReleaseApprovalInput;
  requestId: string;
}) {
  requireCenterId(input.actor);
  return repo.approveAndReleaseUnit(input);
}

export async function decideUnit(input: {
  actor: User;
  unitId: string;
  data: UnitDecisionInput;
  requestId: string;
}) {
  requireCenterId(input.actor);
  return repo.decideUnit(input);
}
