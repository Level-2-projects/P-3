import {
  index,
  integer,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { bloodCenters,bloodRequests } from "../index.js";

export const requestTargets = pgTable(
  "request_targets",
  {
    requestId: uuid("request_id")
      .notNull()
      .references(() => bloodRequests.id, { onDelete: "restrict" }),

    centerId: uuid("center_id")
      .notNull()
      .references(() => bloodCenters.id, { onDelete: "restrict" }),

    roundNo: integer("round_no").notNull(),
    notifiedAt: timestamp("notified_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    respondedAt: timestamp("responded_at", {
      withTimezone: true,
      mode: "date",
    }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.requestId, table.centerId] }),
    centerIndex: index("request_targets_center_idx").on(table.centerId),
  }),
);

export type RequestTarget = typeof requestTargets.$inferSelect;
export type NewRequestTarget = typeof requestTargets.$inferInsert;