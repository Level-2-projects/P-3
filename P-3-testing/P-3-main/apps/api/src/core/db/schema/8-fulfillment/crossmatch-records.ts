import {
  index,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "../1-core/users.js";
import { reservationItems } from "../6-reservations and storage/reservation_items.js";
import { patientSamples } from "./patient-samples.js";

export const crossmatchRecords = pgTable(
  "crossmatch_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reservationItemId: uuid("reservation_item_id")
      .notNull()
      .references(() => reservationItems.id, { onDelete: "restrict" }),
    patientSampleId: uuid("patient_sample_id")
      .notNull()
      .references(() => patientSamples.id, { onDelete: "restrict" }),
    method: varchar("method", { length: 100 }).notNull(),
    result: varchar("result", { length: 30 }).notNull(),
    performedBy: uuid("performed_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    performedAt: timestamp("performed_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    reviewedAt: timestamp("reviewed_at", {
      withTimezone: true,
      mode: "date",
    }),
    reviewDecision: varchar("review_decision", { length: 30 }),
    reviewNote: text("review_note"),
  },
  (table) => ({
    reservationIndex: index("crossmatch_records_reservation_idx").on(
      table.reservationItemId,
    ),
    sampleIndex: index("crossmatch_records_sample_idx").on(
      table.patientSampleId,
    ),
  }),
);
