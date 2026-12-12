import { index, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { users } from "../1-core/users.js";
import { bloodUnits } from "./blood-units.js";
import { unitEvaluationOutcomeEnum } from "./enums.js";

export const unitEvaluations = pgTable(
  "unit_evaluations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),
    evaluatedBy: uuid("evaluated_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    outcome: unitEvaluationOutcomeEnum("outcome").notNull(),
    reasonCode: varchar("reason_code", { length: 100 }).notNull(),
    note: text("note"),
    evaluatedAt: timestamp("evaluated_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    unitEvaluatedIndex: index("unit_evaluations_unit_evaluated_idx").on(
      table.unitId,
      table.evaluatedAt,
    ),
  }),
);

export type UnitEvaluation = typeof unitEvaluations.$inferSelect;
export type NewUnitEvaluation = typeof unitEvaluations.$inferInsert;
