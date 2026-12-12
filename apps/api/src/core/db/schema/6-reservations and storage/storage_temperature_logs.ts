import {
  boolean,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users,bloodCenters } from "../index.js";

export const storageTemperatureLogs = pgTable(
  "storage_temperature_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    centerId: uuid("center_id")
      .notNull()
      .references(() => bloodCenters.id, { onDelete: "restrict" }),

    deviceLabel: varchar("device_label", { length: 100 }).notNull(),
    recordedAt: timestamp("recorded_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    valueC: numeric("value_c", {
      precision: 5,
      scale: 2,
      mode: "number",
    }).notNull(),

    recordedBy: uuid("recorded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),

    deviation: boolean("deviation").notNull().default(false),
    actionTaken: text("action_taken"),
  },
  (table) => ({
    centerRecordedAtIndex: index(
      "storage_temperature_logs_center_recorded_at_idx",
    ).on(table.centerId, table.recordedAt),
  }),
);

export type StorageTemperatureLog = typeof storageTemperatureLogs.$inferSelect;
export type NewStorageTemperatureLog = typeof storageTemperatureLogs.$inferInsert;