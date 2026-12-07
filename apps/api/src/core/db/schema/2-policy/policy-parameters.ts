import { index, jsonb, pgTable, primaryKey, text, uuid, varchar } from "drizzle-orm/pg-core";

import { policyVersions } from "./policy-versions.js";

export const policyParameters = pgTable(
  "policy_parameters",
  {
    policyVersionId: uuid("policy_version_id")
      .notNull()
      .references(() => policyVersions.id, { onDelete: "cascade" }),

    code: varchar("code", { length: 150 }).notNull(),

    class: varchar("class", { length: 100 }).notNull(),

    appliesTo: varchar("applies_to", { length: 100 }).notNull(),

    value: jsonb("value").notNull(),

    unit: varchar("unit", { length: 50 }).notNull(),

    minHard: jsonb("min_hard"),
    maxHard: jsonb("max_hard"),

    tighten: varchar("tighten", { length: 50 }),

    sourceDocument: text("source_document"),
    sourceRef: text("source_ref"),

    verificationStatus: varchar("verification_status", {
      length: 50,
    }).notNull(),
  },
  (table) => ({
    primaryKey: primaryKey({
      name: "policy_parameters_pk",
      columns: [
        table.policyVersionId,
        table.code,
        table.appliesTo,
      ],
    }),

    policyVersionIndex: index(
      "policy_parameters_version_idx",
    ).on(table.policyVersionId),
  }),
);

export type PolicyParameter =
  typeof policyParameters.$inferSelect;

export type NewPolicyParameter =
  typeof policyParameters.$inferInsert;