import { pgEnum } from "drizzle-orm/pg-core";
export const labResultStatusEnum = pgEnum("lab_result_status", [
  "negative",
  "reactive",
  "invalid",
  "inconclusive",
  "determined",
]);

export const releaseDecisionEnum = pgEnum("release_decision", [
  "release",
  "block",
  "discard",
  "retest_authorized",
]);