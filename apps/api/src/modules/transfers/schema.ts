import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const handoverSchema = z.object({
  receiverType: z.enum(["courier", "relative", "hospital_staff"]),
  receiverName: z.string().trim().min(1).max(200).optional(),
  idChecked: z.literal(true),
});

const receiveConditionSchema = z.enum([
  "ok",
  "damaged",
  "temperature_excursion",
  "packaging_compromised",
]);

export const receiveSchema = z
  .object({
    receivedCondition: receiveConditionSchema,
    discrepancyReason: z.string().trim().min(1).max(500).optional(),
  })
  .superRefine((value, context) => {
    if (value.receivedCondition !== "ok" && !value.discrepancyReason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discrepancyReason"],
        message: "A discrepancy reason is required for a non-OK condition",
      });
    }
  });

export const returnSchema = z.object({
  reasonCode: z.string().trim().min(1).max(100),
  note: z.string().trim().max(500).optional(),
});

export const recallSchema = z.object({
  reasonCode: z.string().trim().min(1).max(100).optional(),
  reason: z.string().trim().min(1).max(100).optional(),
  note: z.string().trim().max(500).optional(),
})
  .superRefine((value, context) => {
    if (!value.reasonCode && !value.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reasonCode"],
        message: "reasonCode is required",
      });
    }
  })
  .transform((value) => ({
    reasonCode: value.reasonCode ?? value.reason!,
    note: value.note,
  }));

export const documentTypeSchema = z.enum(["receipt", "label"]);

export type HandoverInput = z.infer<typeof handoverSchema>;
export type ReceiveInput = z.infer<typeof receiveSchema>;
export type ReturnInput = z.infer<typeof returnSchema>;
export type RecallInput = z.infer<typeof recallSchema>;
