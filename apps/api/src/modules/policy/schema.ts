import { z } from "zod";

export const policyDraftSchema = z.object({
  changeReason: z.string().trim().min(10).max(2000),
  changes: z
    .array(
      z.object({
        code: z.string().trim().min(1).max(150),
        appliesTo: z.string().trim().max(100).nullable().optional(),
        value: z.string().trim().min(1).max(500),
      }),
    )
    .min(1)
    .max(100),
});

export const policySignoffSchema = z.object({
  clinicalSignoffName: z.string().trim().min(3).max(255),
  clinicalSignoffRef: z.string().trim().min(3).max(2000),
});

export const policyDraftListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

export type PolicyDraftInput = z.infer<typeof policyDraftSchema>;
export type PolicySignoffInput = z.infer<typeof policySignoffSchema>;
