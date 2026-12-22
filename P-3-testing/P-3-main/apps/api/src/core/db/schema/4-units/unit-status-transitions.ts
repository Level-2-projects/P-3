import {
  pgTable,
  primaryKey,
} from "drizzle-orm/pg-core";

import { userRoleEnum } from "../1-core/enums.js";
import { unitStatusEnum } from "./enums.js";

export const unitStatusTransitions = pgTable(
  "unit_status_transitions",
  {
    fromStatus: unitStatusEnum("from_status").notNull(),
    toStatus: unitStatusEnum("to_status").notNull(),
    allowedRoles: userRoleEnum("allowed_roles").array().notNull(),
  },
  (table) => ({
    primaryKey: primaryKey({
      name: "unit_status_transitions_pk",
      columns: [table.fromStatus, table.toStatus],
    }),
  }),
);

export type UnitStatusTransition =
  typeof unitStatusTransitions.$inferSelect;