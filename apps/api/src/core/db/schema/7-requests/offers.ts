import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users,bloodRequests,bloodCenters } from "../index.js";

export const offers = pgTable(
  "offers",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    requestId: uuid("request_id")
      .notNull()
      .references(() => bloodRequests.id, { onDelete: "restrict" }),

    centerId: uuid("center_id")
      .notNull()
      .references(() => bloodCenters.id, { onDelete: "restrict" }),

    status: varchar("status", { length: 50 }).notNull(),
    qtyrequestedOffered: integer("qtyrequested_offered").notNull(),
    distanceKm: numeric("distance_km", {
      precision: 8,
      scale: 2,
      mode: "number",
    }),
    etaMinutes: integer("eta_minutes"),
    etaIsEstimate: boolean("eta_is_estimate"),
    holdUntil: timestamp("hold_until", {
      withTimezone: true,
      mode: "date",
    }),
    fulfillmentDeadline: timestamp("fulfillment_deadline", {
      withTimezone: true,
      mode: "date",
    }),
    respondedBy: uuid("responded_by").references(() => users.id, {
      onDelete: "restrict",
    }),
  },
  (table) => ({
    requestIndex: index("offers_request_idx").on(table.requestId),
    centerIndex: index("offers_center_idx").on(table.centerId),
  }),
);

export type Offer = typeof offers.$inferSelect;
export type NewOffer = typeof offers.$inferInsert;