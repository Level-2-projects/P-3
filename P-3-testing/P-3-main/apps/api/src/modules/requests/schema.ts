import { z } from "zod";
import { aboGroupEnum, rhTypeEnum } from "../../core/db/schema/index.js";

export const createRequestSchema = z.object({
  patient: z.object({
    nationalId: z.string().trim().min(1).max(20),
    fullName: z.string().trim().min(2).max(255),
    address: z.string().trim().max(500).optional(),
  }),
  component: z.string().trim().min(1).max(100),
  abo: z.enum(aboGroupEnum.enumValues),
  rh: z.enum(rhTypeEnum.enumValues),
  qtyrequestedRequested: z.number().int().min(1).max(20),
  priority: z.enum(["routine", "urgent", "emergency"]),
  patientHbGdl: z.number().min(1).max(25).optional(),
  indication: z.string().trim().max(500).optional(),
});

export const createOfferSchema = z.discriminatedUnion("decision", [
  z.object({
    decision: z.literal("accept"),
  }),
  z.object({
    decision: z.literal("partial"),
    qtyrequestedOffered: z.number().int().min(1).max(20),
  }),
  z.object({
    decision: z.literal("decline"),
    reason: z.string().trim().max(500).optional(),
  }),
]);

export const patientLookupSchema = z.object({
  nationalId: z.string().trim().min(1).max(20),
});

const requestStatusValues = [
  "Open",
  "Covered",
  "InFulfilment",
  "Completed",
  "PartiallyCompleted",
  "Unfulfilled",
  "CancelRequested",
  "Cancelled",
] as const;

export const requestListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().uuid().optional(),
  status: z.enum(requestStatusValues).optional(),
});

export const inboxQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().uuid().optional(),
});


export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type PatientLookupInput = z.infer<typeof patientLookupSchema>;
export type RequestListQuery = z.infer<typeof requestListQuerySchema>;
export type InboxQuery = z.infer<typeof inboxQuerySchema>;
