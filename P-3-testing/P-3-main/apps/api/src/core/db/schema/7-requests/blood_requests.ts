import {
  AnyPgColumn,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { institutions,users,patients,aboGroupEnum, rhTypeEnum } from "../index.js";

export const paperAuthorizationEnum = pgEnum("paper_authorization", [
  "pending",
  "verified",
]);

export const bloodRequests = pgTable(
  "blood_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    institutionId: uuid("institution_id")
      .notNull()
      .references(() => institutions.id, { onDelete: "restrict" }),

    requestedBy: uuid("requested_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),

    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "restrict" }),

    component: varchar("component_type", { length: 100 }).notNull(),
    abo: aboGroupEnum("abo"),
    rh: rhTypeEnum("rh"),
    qtyrequestedRequested: integer("qtyrequested_requested").notNull(),
    priority: varchar("priority", { length: 50 }).notNull(),
    requiredBy: timestamp("required_by", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    status: varchar("status", { length: 50 }).notNull(),

    qtyrequestedApproved: integer("qtyrequested_approved"),
    qtyrequestedReceived: integer("qtyrequested_received"),
    
    patientHbGdl: numeric("patient_hb_g_dl", {
      precision: 4,
      scale: 2,
      mode: "number",
    }),

    indication: text("indication"),

    paperAuthorization: paperAuthorizationEnum("paper_authorization")
      .notNull()
      .default("pending"),

    cancelledAt: timestamp("cancelled_at", {
      withTimezone: true,
      mode: "date",
    }),

    parentRequestId: uuid("parent_request_id").references(
      (): AnyPgColumn => bloodRequests.id,
      { onDelete: "restrict" },
    ),
  },
  (table) => ({
    institutionIndex: index("blood_requests_institution_idx").on(
      table.institutionId,
    ),
    patientIndex: index("blood_requests_patient_idx").on(table.patientId),
    requestedByIndex: index("blood_requests_requested_by_idx").on(
      table.requestedBy,
    ),
  }),
);

export type BloodRequest = typeof bloodRequests.$inferSelect;
export type NewBloodRequest = typeof bloodRequests.$inferInsert;