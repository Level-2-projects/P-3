import { z } from "zod";

export const kbArticleStatusSchema = z.enum([
  "draft",
  "pending",
  "published",
  "rejected",
]);

export const createKbArticleSchema = z
  .object({
    question: z.string().trim().min(3).max(2000),
    answer: z.string().trim().min(1).max(100_000),
    keywords: z
      .array(z.string().trim().min(1).max(100))
      .min(1)
      .max(50),
    sourceRef: z.string().trim().min(1).max(2000),
  })
  .strict();

export const kbListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    status: kbArticleStatusSchema.optional(),
  })
  .strict();

export const kbReviewSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    notes: z.string().trim().min(1).max(2000).optional(),
    note: z.string().trim().min(1).max(2000).optional(),
  })
  .strict()
  .transform((input) => ({
    decision: input.decision,
    notes: input.notes ?? input.note,
  }))
  .superRefine((input, context) => {
    if (input.decision === "reject" && !input.notes) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A reason is required when rejecting an article",
        path: ["notes"],
      });
    }
  });

export type CreateKbArticleInput = z.infer<typeof createKbArticleSchema>;
export type KbListQuery = z.infer<typeof kbListQuerySchema>;
export type KbReviewInput = z.infer<typeof kbReviewSchema>;
