import {
  boolean,
  index,
  jsonb,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users } from "../1-core/users.js";
import { bloodUnits } from "./blood-units.js";
import { unitStatusEnum } from "./enums.js";

export const unitEvents = pgTable(
  "unit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),

    eventType: varchar("event_type", { length: 100 }).notNull(),
    fromStatus: unitStatusEnum("from_status"),
    toStatus: unitStatusEnum("to_status"),

    actorId: uuid("actor_id").references(
      () => users.id,
      { onDelete: "restrict" },
    ),

    eventAt: timestamp("event_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),

    recordedAt: timestamp("recorded_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),

    lateEntry: boolean("late_entry").notNull().default(false),
    reasonCode: varchar("reason_code", { length: 100 }),
    meta: jsonb("meta"),
  },
  (table) => ({
    unitIndex: index("unit_events_unit_idx").on(table.unitId),
    eventAtIndex: index("unit_events_event_at_idx").on(table.eventAt),
  }),
);

export type UnitEvent = typeof unitEvents.$inferSelect;
export type NewUnitEvent = typeof unitEvents.$inferInsert;