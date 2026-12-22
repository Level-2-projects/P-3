import {
  boolean,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "../1-core/users.js";
import { offers } from "../7-requests/offers.js";

export const handovers = pgTable("handovers", {
  id: uuid("id").defaultRandom().primaryKey(),
  offerId: uuid("offer_id")
    .notNull()
    .references(() => offers.id, { onDelete: "restrict" }),
  handedOverAt: timestamp("handed_over_at", {
    withTimezone: true,
    mode: "date",
  })
    .notNull()
    .defaultNow(),
  handedOverBy: uuid("handed_over_by")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  receiverType: varchar("receiver_type", { length: 30 }).notNull(),
  receiverNameEnc: varchar("receiver_name_enc", { length: 1000 }),
  idChecked: boolean("id_checked").notNull(),
});
