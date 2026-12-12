import {
  AnyPgColumn,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { labTestOrders, users } from "./../index.js";
import { labResultStatusEnum } from "./enums.js";

export const labResults = pgTable(
  "lab_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    
    orderId: uuid("order_id")
      .notNull()
      .references(() => labTestOrders.id, { onDelete: "restrict" }),
    
      resultStatus: labResultStatusEnum("result_status").notNull(),
    value: jsonb("value"),
    performedBy: uuid("performed_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    performedAt: timestamp("performed_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    supersedesId: uuid("supersedes_id").references(
      (): AnyPgColumn => labResults.id,
      { onDelete: "restrict" },
    ),
    retestRound: integer("retest_round").notNull().default(0),
    reason: text("reason"),
  },
  (table) => ({
    orderIndex: index("lab_results_order_idx").on(table.orderId),
    supersedesIndex: index("lab_results_supersedes_idx").on(table.supersedesId),
  }),
);

export type LabResult = typeof labResults.$inferSelect;
export type NewLabResult = typeof labResults.$inferInsert;