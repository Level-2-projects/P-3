import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { labResults,users } from "./../index.js";

export const labResultReviews = pgTable(
  "lab_result_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    resultId: uuid("result_id")
      .notNull()
      .references(() => labResults.id, { onDelete: "restrict" }),
    reviewerId: uuid("reviewer_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    decision: varchar("decision", { length: 50 }).notNull(),
    reviewedAt: timestamp("reviewed_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    note: text("note"),
  },
  (table) => ({
    resultIndex: index("lab_result_reviews_result_idx").on(table.resultId),
  }),
);

export type LabResultReview = typeof labResultReviews.$inferSelect;
export type NewLabResultReview = typeof labResultReviews.$inferInsert;