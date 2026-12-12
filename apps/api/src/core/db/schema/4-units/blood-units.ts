import {
  boolean,
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { bloodCenters } from "../1-core/blood-centers.js";
import { policyVersions } from "../2-policy/policy-versions.js";
import { donations } from "../3-donors/donations.js";
import { aboGroupEnum, rhTypeEnum, unitStatusEnum } from "./enums.js";

export const bloodUnits = pgTable(
  "blood_units",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    donationId: uuid("donation_id")
      .notNull()
      .references(() => donations.id, { onDelete: "restrict" }),

    unitNumber: varchar("unit_number", { length: 100 }).notNull(),
    labelCode: varchar("label_code", { length: 100 }),
    componentType: varchar("component_type", { length: 100 }),

    abo: aboGroupEnum("abo"),
    rh: rhTypeEnum("rh"),

    status: unitStatusEnum("status")
      .notNull()
      .default("quarantined"),

    expiryAt: timestamp("expiry_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),

    expiryPolicyVersionId: uuid("expiry_policy_version_id").references(
      () => policyVersions.id,
      { onDelete: "restrict" },
    ),

    centerId: uuid("center_id")
      .notNull()
      .references(() => bloodCenters.id, { onDelete: "restrict" }),

    version: integer("version").notNull().default(1),
    expiryException: boolean("expiry_exception")
      .notNull()
      .default(false),
  },
  (table) => ({
    unitNumberUnique: uniqueIndex(
      "blood_units_unit_number_unique_idx",
    ).on(table.unitNumber),

    donationIndex: index("blood_units_donation_idx").on(
      table.donationId,
    ),

    centerIndex: index("blood_units_center_idx").on(table.centerId),
  }),
);

export type BloodUnit = typeof bloodUnits.$inferSelect;
export type NewBloodUnit = typeof bloodUnits.$inferInsert;