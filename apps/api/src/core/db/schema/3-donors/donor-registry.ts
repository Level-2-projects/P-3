import {
  date,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  text,
} from "drizzle-orm/pg-core";

import { bloodCenters } from "../1-core/blood-centers.js";
import { donorFitnessEnum } from "./enums.js";

export const donorRegistry = pgTable(
  "donor_registry",
  {
    registryNo: uuid("registry_no").defaultRandom().primaryKey(),

    idIdx: varchar("id_idx", { length: 128 })
      .notNull(),

    fullNameEnc: text("full_name_enc"),

    fitness: donorFitnessEnum("fitness").notNull(),

    deferredUntil: timestamp("deferred_until", {
      withTimezone: true,
      mode: "date",
    }),

    lastDonationAt: timestamp("last_donation_at", {
      withTimezone: true,
      mode: "date",
    }),

    lastCenterId: uuid("last_center_id").references(
      () => bloodCenters.id,
      { onDelete: "set null" },
    ),
  },
  (table) => ({
    idIdxUnique: uniqueIndex(
      "donor_registry_id_idx_unique",
    ).on(table.idIdx),
  }),
);

export type DonorRegistry =
  typeof donorRegistry.$inferSelect;

export type NewDonorRegistry =
  typeof donorRegistry.$inferInsert;