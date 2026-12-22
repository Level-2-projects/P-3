import { pgEnum } from "drizzle-orm/pg-core";

export const kbArticleStatusEnum = pgEnum("kb_article_status", [
  "draft",
  "pending",
  "published",
  "rejected",
]);
