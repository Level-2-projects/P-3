import { index, pgTable, uuid, varchar } from "drizzle-orm/pg-core";

import { bloodUnits } from "../4-units/blood-units.js";

export const labTestOrders = pgTable(
  "lab_test_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),

    testCode: varchar("test_code", { length: 100 }).notNull(),
    status: varchar("status", { length: 50 }).notNull(),
  },
  (table) => ({
    unitIndex: index("lab_test_orders_unit_idx").on(table.unitId),
  }) // unitIndex is used to optimize queries that filter by unitId,
  //  which is a common operation when retrieving lab test orders for a specific blood unit.
);

export type LabTestOrder = typeof labTestOrders.$inferSelect;
export type NewLabTestOrder = typeof labTestOrders.$inferInsert;