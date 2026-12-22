import {
  index,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { bloodCenters } from "../1-core/blood-centers.js";
import { donors } from "./donors.js";
import { donorVisitStatusEnum } from "./enums.js";

export const visits = pgTable(
  "visits",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    donorId: uuid("donor_id")
      .notNull()
      .references(() => donors.id, { onDelete: "restrict" }),

    centerId: uuid("center_id")
      .notNull()
      .references(() => bloodCenters.id, { onDelete: "restrict" }),

    visitAt: timestamp("visit_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),

    status: donorVisitStatusEnum("status")
      .notNull()
      .default("registered"),
  },
  (table) => ({
    donorIndex: index("visits_donor_idx").on(table.donorId),
    centerIndex: index("visits_center_idx").on(table.centerId),
  }),
);

export type Visit = typeof visits.$inferSelect;
export type NewVisit = typeof visits.$inferInsert;