import { pgEnum } from "drizzle-orm/pg-core";

export const donorFitnessEnum = pgEnum("donor_fitness", [
  "fit",
  "deferred_temp",
  "deferred_perm",
]);

export const donorVisitStatusEnum = pgEnum("donor_visit_status", [
  "registered",
  "consented",
  "screening",
  "deferred",
  "accepted",
  "collected",
  "closed",
  "abandoned",
]);

export const consentTypeEnum = pgEnum("consent_type", [
  "donation",
  "testing_notification",
]);

export const glucoseContextEnum = pgEnum("glucose_context", [
  "fasting",
  "random",
]);

export const assessmentDecisionEnum = pgEnum("assessment_decision", [
  "accepted",
  "deferred",
]);