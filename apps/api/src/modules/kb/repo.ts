import { desc, eq } from "drizzle-orm";
import { db } from "../../core/DB_connection.js";
import { auditEvents } from "../../core/db/schema/1-core/audit-events.js";
import type { User } from "../../core/db/schema/1-core/users.js";
import { kbArticles } from "../../core/db/schema/8-content/kb-articles.js";
import { KbError } from "./errors.js";
import type {
  CreateKbArticleInput,
  KbListQuery,
  KbReviewInput,
} from "./schema.js";

type ArticleListQuery = Pick<KbListQuery, "limit" | "status">;

export async function listArticles(query: ArticleListQuery) {
  const rows = await db
    .select()
    .from(kbArticles)
    .where(query.status ? eq(kbArticles.status, query.status) : undefined)
    .orderBy(desc(kbArticles.createdAt), desc(kbArticles.id))
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  return {
    items: hasMore ? rows.slice(0, query.limit) : rows,
    hasMore,
  };
}

export async function createArticle(input: {
  actor: User;
  data: CreateKbArticleInput;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const [article] = await tx
      .insert(kbArticles)
      .values({
        question: input.data.question,
        answer: input.data.answer,
        keywords: input.data.keywords,
        sourceRef: input.data.sourceRef,
        authorId: input.actor.id,
      })
      .returning();

    if (!article) throw new Error("Failed to create KB article");

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "kb_article_create",
      entityType: "kb_article",
      entityId: article.id,
      outcome: "success",
      requestId: input.requestId,
      meta: { status: article.status },
    });

    return article;
  });
}

export async function submitArticle(input: {
  articleId: string;
  actor: User;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const [article] = await tx
      .select()
      .from(kbArticles)
      .where(eq(kbArticles.id, input.articleId))
      .for("update")
      .limit(1);

    if (!article) throw new KbError("KB_ARTICLE_NOT_FOUND");
    if (
      article.authorId !== input.actor.id &&
      input.actor.role !== "system_admin"
    ) {
      throw new KbError("KB_AUTHOR_MISMATCH");
    }
    if (article.status !== "draft") {
      throw new KbError("KB_INVALID_STATE");
    }

    const now = new Date();
    const [updated] = await tx
      .update(kbArticles)
      .set({ status: "pending", submittedAt: now, updatedAt: now })
      .where(eq(kbArticles.id, article.id))
      .returning();

    if (!updated) throw new Error("Failed to submit KB article");

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "kb_article_submit",
      entityType: "kb_article",
      entityId: article.id,
      outcome: "success",
      requestId: input.requestId,
      meta: { from: article.status, to: updated.status },
    });

    return updated;
  });
}

export async function reviewArticle(input: {
  articleId: string;
  actor: User;
  data: KbReviewInput;
  requestId: string;
}) {
  return db.transaction(async (tx) => {
    const [article] = await tx
      .select()
      .from(kbArticles)
      .where(eq(kbArticles.id, input.articleId))
      .for("update")
      .limit(1);

    if (!article) throw new KbError("KB_ARTICLE_NOT_FOUND");
    if (article.authorId === input.actor.id) {
      throw new KbError("KB_SELF_REVIEW");
    }
    if (article.status !== "pending") {
      throw new KbError("KB_INVALID_STATE");
    }

    const now = new Date();
    const [updated] = await tx
      .update(kbArticles)
      .set({
        status: input.data.decision === "approve" ? "published" : "rejected",
        reviewerId: input.actor.id,
        reviewedAt: now,
        reviewNotes: input.data.notes ?? null,
        publishedAt: input.data.decision === "approve" ? now : null,
        updatedAt: now,
      })
      .where(eq(kbArticles.id, article.id))
      .returning();

    if (!updated) throw new Error("Failed to review KB article");

    await tx.insert(auditEvents).values({
      actorId: input.actor.id,
      actorRole: input.actor.role,
      institutionId: input.actor.institutionId,
      centerId: input.actor.centerId,
      action: "kb_article_review",
      entityType: "kb_article",
      entityId: article.id,
      outcome: "success",
      requestId: input.requestId,
      meta: {
        decision: input.data.decision,
        from: article.status,
        to: updated.status,
      },
    });

    return updated;
  });
}

export async function getPublishedArticles(limit: number) {
  const rows = await db
    .select({
      id: kbArticles.id,
      question: kbArticles.question,
      answer: kbArticles.answer,
      keywords: kbArticles.keywords,
      sourceRef: kbArticles.sourceRef,
      version: kbArticles.version,
      publishedAt: kbArticles.publishedAt,
    })
    .from(kbArticles)
    .where(eq(kbArticles.status, "published"))
    .orderBy(desc(kbArticles.publishedAt), desc(kbArticles.id))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  return {
    items: hasMore ? rows.slice(0, limit) : rows,
    hasMore,
  };
}

