import {
  date,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
  text,
} from "drizzle-orm/pg-core";

import { bloodCenters } from "../1-core/blood-centers.js";

export const donors = pgTable(
  "donors",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    centerId: uuid("center_id")
      .notNull()
      .references(() => bloodCenters.id, { onDelete: "restrict" }),

    donorCardNo: varchar("donor_card_no", { length: 100 }),

    fullNameEnc: text("full_name_enc").notNull(),
    nationalIdEnc: text("national_id_enc").notNull(),
    nationalIdIdx: varchar("national_id_idx", { length: 128 }).notNull(),
    phoneEnc: text("phone_enc"),

    birthDate: date("birth_date", { mode: "string" }),
    sex: varchar("sex", { length: 20 }),
    addressGovernorate: varchar("address_governorate", { length: 100 }),
  },
  (table) => ({
    centerNationalIdUnique: uniqueIndex(
      "donors_center_national_id_idx_unique",
    ).on(table.centerId, table.nationalIdIdx),
  }),
);

export type Donor = typeof donors.$inferSelect;
export type NewDonor = typeof donors.$inferInsert;