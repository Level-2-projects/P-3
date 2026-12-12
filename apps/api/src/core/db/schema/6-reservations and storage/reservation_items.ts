import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { bloodUnits } from "../4-units/blood-units.js";

export const reservationItems = pgTable(
  "reservation_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    offerId: uuid("offer_id").notNull(),

    unitId: uuid("unit_id")
      .notNull()
      .references(() => bloodUnits.id, { onDelete: "restrict" }),

    active: boolean("active").notNull().default(true),
    releasedAt: timestamp("released_at", {
      withTimezone: true,
      mode: "date",
    }),
    releaseReason: varchar("release_reason", { length: 100 }),
  },
  (table) => ({
    activeUnitUnique: uniqueIndex("reservation_items_active_unit_idx")
      .on(table.unitId)
      .where(sql`${table.active} = true`),
    offerIndex: index("reservation_items_offer_idx").on(table.offerId),
  }),
);

export type ReservationItem = typeof reservationItems.$inferSelect;
export type NewReservationItem = typeof reservationItems.$inferInsert;