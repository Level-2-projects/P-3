import {
  index,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "../1-core/users.js";

export const formIssuances = pgTable(
  "form_issuances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formType: varchar("form_type", { length: 50 }).notNull(),
    formNo: varchar("form_no", { length: 100 }).notNull(),
    entityType: varchar("entity_type", { length: 50 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    generatedBy: uuid("generated_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    generatedAt: timestamp("generated_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    contentHash: varchar("content_hash", { length: 64 }).notNull(),
  },
  (table) => ({
    entityIndex: index("form_issuances_entity_idx").on(
      table.entityType,
      table.entityId,
    ),
  }),
);
