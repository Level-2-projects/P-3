import {
  index,
  pgTable,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users,bloodUnits,policyVersions } from "../index.js";
import { releaseDecisionEnum } from "./enums.js";

export const releaseDecisions = pgTable(
  "release_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),
    decision: releaseDecisionEnum("decision").notNull(),
    decidedBy: uuid("decided_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    reasonCode: varchar("reason_code", { length: 100 }),
    policyVersionId: uuid("policy_version_id")
      .notNull()
      .references(() => policyVersions.id, { onDelete: "restrict" }),
  },
  (table) => ({
    unitIndex: index("release_decisions_unit_idx").on(table.unitId),
  }),
);

export type ReleaseDecision = typeof releaseDecisions.$inferSelect;
export type NewReleaseDecision = typeof releaseDecisions.$inferInsert;