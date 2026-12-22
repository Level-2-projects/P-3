import {
  index,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { bloodUnits } from "../4-units/blood-units.js";
import { transfers } from "./transfers.js";

export const transferItems = pgTable(
  "transfer_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transferId: uuid("transfer_id")
      .notNull()
      .references(() => transfers.id, { onDelete: "restrict" }),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),
    dispatchedCondition: varchar("dispatched_condition", { length: 50 }),
    receivedCondition: varchar("received_condition", { length: 50 }),
    receivedAt: timestamp("received_at", {
      withTimezone: true,
      mode: "date",
    }),
    discrepancyReason: varchar("discrepancy_reason", { length: 500 }),
  },
  (table) => ({
    transferIndex: index("transfer_items_transfer_idx").on(table.transferId),
    unitIndex: index("transfer_items_unit_idx").on(table.unitId),
  }),
);
