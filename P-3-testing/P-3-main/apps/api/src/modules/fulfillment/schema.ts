import { z } from "zod";
import { aboGroupEnum, rhTypeEnum } from "../../core/db/schema/index.js";

export const uuidSchema = z.string().uuid();

export const offerListSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(100),
  cursor: z.string().uuid().optional(),
});

export const paperVerificationSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});

export const patientSampleSchema = z.object({
  tubeType: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.enum(["EDTA"])),
  labelVerified: z.boolean(),
});

export const typingSchema = z.object({
  abo: z.enum(aboGroupEnum.enumValues),
  rh: z.enum(rhTypeEnum.enumValues),
});

export const typingReviewSchema = z.object({
  decision: z
    .enum(["confirmed", "rejected", "confirm", "reject"])
    .transform((value) => (value === "confirm" ? "confirmed" : value === "reject" ? "rejected" : value)),
  note: z.string().trim().max(1000).optional(),
});

export const crossmatchSchema = z.object({
  patientSampleId: z.string().uuid().optional(),
  method: z.string().trim().min(1).max(100),
  result: z.enum(["compatible", "incompatible", "inconclusive"]),
});

export const crossmatchReviewSchema = z.object({
  decision: z
    .enum(["confirmed", "rejected", "confirm", "reject"])
    .transform((value) => (value === "confirm" ? "confirmed" : value === "reject" ? "rejected" : value)),
  note: z.string().trim().max(1000).optional(),
});

export type OfferListQuery = z.infer<typeof offerListSchema>;
export type PaperVerificationInput = z.infer<typeof paperVerificationSchema>;
export type PatientSampleInput = z.infer<typeof patientSampleSchema>;
export type TypingInput = z.infer<typeof typingSchema>;
export type TypingReviewInput = z.infer<typeof typingReviewSchema>;
export type CrossmatchInput = z.infer<typeof crossmatchSchema>;
export type CrossmatchReviewInput = z.infer<typeof crossmatchReviewSchema>;
