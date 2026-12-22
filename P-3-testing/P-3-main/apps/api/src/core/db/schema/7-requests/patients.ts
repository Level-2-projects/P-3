import {
  index,
  integer,
  pgTable,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { institutions } from "../index.js";

export const patients = pgTable(
  "patients",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    institutionId: uuid("institution_id")
      .notNull()
      .references(() => institutions.id, { onDelete: "restrict" }),

    patientRef: varchar("patient_ref", { length: 100 }).notNull(),
    keyVer: integer("key_ver").notNull().default(0),
    fullNameEnc: text("full_name_enc").notNull(),
    nationalIdEnc: text("national_id_enc").notNull(),
    nationalIdIdx: varchar("national_id_idx", { length: 128 }).notNull(),
    addressEnc: text("address_enc"),
  },
  (table) => ({
    institutionIndex: index("patients_institution_idx").on(
      table.institutionId,
    ),
    patientRefIndex: index("patients_patient_ref_idx").on(table.patientRef),
  }),
);

export type Patient = typeof patients.$inferSelect;
export type NewPatient = typeof patients.$inferInsert;