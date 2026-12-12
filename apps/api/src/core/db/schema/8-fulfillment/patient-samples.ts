import {
  boolean,
  index,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "../1-core/users.js";
import { aboGroupEnum, rhTypeEnum } from "../4-units/enums.js";
import { offers } from "../7-requests/offers.js";

export const patientSamples = pgTable(
  "patient_samples",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "restrict" }),
    tubeType: varchar("tube_type", { length: 50 }).notNull(),
    receivedBy: uuid("received_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    receivedAt: timestamp("received_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    labelVerified: boolean("label_verified").notNull(),
    status: varchar("status", { length: 30 }).notNull(),
    typedAbo: aboGroupEnum("typed_abo"),
    typedRh: rhTypeEnum("typed_rh"),
    typedBy: uuid("typed_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    typingReviewedAt: timestamp("typing_reviewed_at", {
      withTimezone: true,
      mode: "date",
    }),
  },
  (table) => ({
    offerIndex: index("patient_samples_offer_idx").on(table.offerId),
  }),
);
