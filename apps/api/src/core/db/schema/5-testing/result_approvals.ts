import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users,bloodUnits } from "../index.js";

export const resultApprovals = pgTable(
  "result_approvals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),
    approvedBy: uuid("approved_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    approvedAt: timestamp("approved_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    resultsHash: text("results_hash").notNull(),
  },
  (table) => ({
    unitIndex: index("result_approvals_unit_idx").on(table.unitId),
  }),
);

export type ResultApproval = typeof resultApprovals.$inferSelect;
export type NewResultApproval = typeof resultApprovals.$inferInsert;