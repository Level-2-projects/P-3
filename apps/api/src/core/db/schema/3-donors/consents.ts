import {
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users } from "../1-core/users.js";
import { visits } from "./visits.js";
import { consentTypeEnum } from "./enums.js";

export const consents = pgTable(
  "consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    visitId: uuid("visit_id")
      .notNull()
      .references(() => visits.id, { onDelete: "restrict" }),

    type: consentTypeEnum("type").notNull(),

    formVersion: varchar("form_version", { length: 50 }).notNull(),

    signedAt: timestamp("signed_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),

    recordedBy: uuid("recorded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
  },
  (table) => ({
    visitTypeUnique: uniqueIndex(
      "consents_visit_type_unique_idx",
    ).on(table.visitId, table.type),
  }),
);

export type Consent = typeof consents.$inferSelect;
export type NewConsent = typeof consents.$inferInsert;