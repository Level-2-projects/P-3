import {
  jsonb,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { policyVersions } from "../2-policy/policy-versions.js";
import { users } from "../1-core/users.js";
import { visits } from "./visits.js";
import { assessmentDecisionEnum, glucoseContextEnum } from "./enums.js";

export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    visitId: uuid("visit_id")
      .notNull()
      .references(() => visits.id, { onDelete: "restrict" }),

    questionnaireVersion: varchar("questionnaire_version", {
      length: 50,
    }).notNull(),

    answers: jsonb("answers").notNull(),
    systolic: numeric("systolic", { precision: 5, scale: 1 }),
    diastolic: numeric("diastolic", { precision: 5, scale: 1 }),
    pulse: numeric("pulse", { precision: 5, scale: 1 }),
    temperatureC: numeric("temperature_c", { precision: 4, scale: 2 }),
    weightKg: numeric("weight_kg", { precision: 5, scale: 2 }),
    hbGDl: numeric("hb_g_dl", { precision: 4, scale: 2 }),
    glucoseMgDl: numeric("glucose_mg_dl", { precision: 6, scale: 2 }),
    glucoseContext: glucoseContextEnum("glucose_context"),

    ruleResults: jsonb("rule_results").notNull(),

    policyVersionId: uuid("policy_version_id")
      .notNull()
      .references(() => policyVersions.id, { onDelete: "restrict" }),

    decision: assessmentDecisionEnum("decision"),

    decidedBy: uuid("decided_by").references(
      () => users.id,
      { onDelete: "restrict" },
    ),

    medicalReasonCode: varchar("medical_reason_code", {
      length: 100,
    }),

    deferredUntil: timestamp("deferred_until", {
      withTimezone: true,
      mode: "date",
    }),
  },
  (table) => ({
    visitUnique: uniqueIndex(
      "assessments_visit_unique_idx",
    ).on(table.visitId),
  }),
);

export type Assessment = typeof assessments.$inferSelect;
export type NewAssessment = typeof assessments.$inferInsert;