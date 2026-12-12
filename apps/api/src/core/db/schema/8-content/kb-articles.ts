import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "../1-core/users.js";
import { kbArticleStatusEnum } from "./enums.js";

export const kbArticles = pgTable(
  "kb_articles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    keywords: text("keywords").array().notNull().default([]),
    sourceRef: text("source_ref").notNull(),
    status: kbArticleStatusEnum("status").notNull().default("draft"),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    reviewerId: uuid("reviewer_id").references(() => users.id, {
      onDelete: "restrict",
    }),
    version: integer("version").notNull().default(1),
    submittedAt: timestamp("submitted_at", {
      withTimezone: true,
      mode: "date",
    }),
    reviewedAt: timestamp("reviewed_at", {
      withTimezone: true,
      mode: "date",
    }),
    reviewNotes: text("review_notes"),
    publishedAt: timestamp("published_at", {
      withTimezone: true,
      mode: "date",
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    statusCreatedAtIndex: index("kb_articles_status_created_at_idx").on(
      table.status,
      table.createdAt,
    ),
    authorIndex: index("kb_articles_author_id_idx").on(table.authorId),
  }),
);

export type KbArticle = typeof kbArticles.$inferSelect;
export type NewKbArticle = typeof kbArticles.$inferInsert;
