import {
  index,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { bloodCenters } from "../1-core/blood-centers.js";
import { institutions } from "../1-core/institutions.js";
import { offers } from "../7-requests/offers.js";

export const transfers = pgTable(
  "transfers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "restrict" }),
    fromCenterId: uuid("from_center_id")
      .notNull()
      .references(() => bloodCenters.id, { onDelete: "restrict" }),
    toInstitutionId: uuid("to_institution_id")
      .notNull()
      .references(() => institutions.id, { onDelete: "restrict" }),
    status: varchar("status", { length: 30 }).notNull(),
    dispatchedAt: timestamp("dispatched_at", {
      withTimezone: true,
      mode: "date",
    }),
    receivedAt: timestamp("received_at", {
      withTimezone: true,
      mode: "date",
    }),
  },
  (table) => ({
    offerIndex: index("transfers_offer_idx").on(table.offerId),
  }),
);
