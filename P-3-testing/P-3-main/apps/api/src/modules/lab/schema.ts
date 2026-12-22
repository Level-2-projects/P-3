import { z } from "zod";
import { labResultStatusEnum } from "../../core/db/schema/index.js";

export const uuidParamSchema = z.string().uuid();

export const labResultSchema = z.object({
  orderId: z.string().uuid(),
  resultStatus: z.enum(labResultStatusEnum.enumValues),
  value: z.unknown().optional(),
  reason: z.string().trim().max(1000).optional(),
});

export const labResultReviewSchema = z.object({
  decision: z
    .enum(["confirmed", "rejected", "confirm", "reject"])
    .transform((value) =>
      value === "confirm" ? "confirmed" : value === "reject" ? "rejected" : value,
    ),
  note: z.string().trim().max(1000).optional(),
});

export const unitDecisionSchema = z.object({
  decision: z.enum(["block", "discard", "retest_authorized"]),
  reasonCode: z.string().trim().min(1).max(100),
  note: z.string().trim().max(1000).optional(),
});

export const releaseApprovalSchema = z.object({
  reasonCode: z.string().trim().min(1).max(100).optional(),
});

export type LabResultInput = z.infer<typeof labResultSchema>;
export type LabResultReviewInput = z.infer<typeof labResultReviewSchema>;
export type UnitDecisionInput = z.infer<typeof unitDecisionSchema>;
export type ReleaseApprovalInput = z.infer<typeof releaseApprovalSchema>;