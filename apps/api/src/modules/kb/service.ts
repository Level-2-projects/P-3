import type { User } from "../../core/db/schema/1-core/users.js";
import { KbError } from "./errors.js";
import * as repo from "./repo.js";
import type {
  CreateKbArticleInput,
  KbListQuery,
  KbReviewInput,
} from "./schema.js";

function assertCanEdit(actor: User): void {
  if (actor.role !== "system_admin") {
    throw new KbError("KB_FORBIDDEN");
  }
}

function assertCanReview(actor: User): void {
  if (actor.role !== "system_admin") {
    throw new KbError("KB_FORBIDDEN");
  }
}

export async function listArticles(query: KbListQuery) {
  return repo.listArticles(query);
}

export async function listPublishedArticles(limit: number) {
  return repo.getPublishedArticles(limit);
}

export async function createArticle(input: {
  actor: User;
  data: CreateKbArticleInput;
  requestId: string;
}) {
  assertCanEdit(input.actor);
  return repo.createArticle(input);
}

export async function submitArticle(input: {
  articleId: string;
  actor: User;
  requestId: string;
}) {
  assertCanEdit(input.actor);
  return repo.submitArticle(input);
}

export async function reviewArticle(input: {
  articleId: string;
  actor: User;
  data: KbReviewInput;
  requestId: string;
}) {
  assertCanReview(input.actor);
  return repo.reviewArticle(input);
}
