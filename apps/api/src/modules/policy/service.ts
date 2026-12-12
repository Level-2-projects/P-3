import type { User } from "../../core/db/schema/index.js";
import * as repo from "./repo.js";
import type {
  PolicyDraftInput,
  PolicySignoffInput,
} from "./schema.js";

export { PolicyError } from "./errors.js";

export async function getActivePolicy() {
  return repo.getActivePolicy();
}

export async function listPolicyDrafts(limit: number) {
  return repo.listPolicyDrafts(limit);
}

export async function createPolicyDraft(input: {
  actor: User;
  data: PolicyDraftInput;
  requestId: string;
}) {
  return repo.createPolicyDraft(input);
}

export async function approvePolicyDraft(input: {
  versionId: string;
  actor: User;
  requestId: string;
}) {
  return repo.approvePolicyDraft(input);
}

export async function signoffPolicyDraft(input: {
  versionId: string;
  actor: User;
  data: PolicySignoffInput;
  requestId: string;
}) {
  return repo.signoffPolicyDraft(input);
}
