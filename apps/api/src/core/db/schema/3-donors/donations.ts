import {
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users } from "../1-core/users.js";
import { visits } from "./visits.js";

export const donations = pgTable(
  "donations",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    visitId: uuid("visit_id")
      .notNull()
      .references(() => visits.id, { onDelete: "restrict" }),

    collectedAt: timestamp("collected_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),

    collectedBy: uuid("collected_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),

    responsiblePhysicianId: uuid("responsible_physician_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),

    bagType: varchar("bag_type", { length: 100 }),
    anticoagulantSolution: varchar("anticoagulant_solution", {
      length: 100,
    }),
    lotNo: varchar("lot_no", { length: 100 }),
  },
  (table) => ({
    visitUnique: uniqueIndex(
      "donations_visit_unique_idx",
    ).on(table.visitId),
  }),
);

export type Donation = typeof donations.$inferSelect;
export type NewDonation = typeof donations.$inferInsert;