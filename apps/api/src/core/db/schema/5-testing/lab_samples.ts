import { pgTable, uuid, varchar, timestamp, index } from "drizzle-orm/pg-core";
import { bloodUnits,users } from "./../index.js";

export const labSamples = pgTable(
  "lab_samples",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),

    sampleType: varchar("sample_type", { length: 100 }).notNull(),
    collectedAt: timestamp("collected_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    receivedAt: timestamp("received_at", {
      withTimezone: true,
      mode: "date",
    }),
    receivedBy: uuid("received_by").references(() => users.id, {
      onDelete: "restrict",
    }),
  },
  (table) => ({
    unitIndex: index("lab_samples_unit_idx").on(table.unitId),
  }),
);

export type LabSample = typeof labSamples.$inferSelect;
export type NewLabSample = typeof labSamples.$inferInsert;
