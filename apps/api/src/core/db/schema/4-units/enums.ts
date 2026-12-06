import { pgEnum } from "drizzle-orm/pg-core";

export const unitStatusEnum = pgEnum("unit_status", [
  "quarantined",
  "released",
  "blocked",
  "discarded",
  "reserved",
  "issued",
  "in_transit",
  "received",
  "returned",
  "expired",
  "recalled",
]);

export const aboGroupEnum = pgEnum("abo_group", [
  "A",
  "B",
  "AB",
  "O",
]);

export const rhTypeEnum = pgEnum("rh_type", [
  "positive",
  "negative",
]);