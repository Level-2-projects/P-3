import { z } from "zod";

const nationalId = z.string().trim().min(1).max(20);

export const donorLookupSchema = z.object({ nationalId });

export const createDonorSchema = z.object({
  nationalId,
  fullName: z.string().trim().min(2).max(255),
  phone: z.string().trim().max(40).optional(),
  birthDate: z.string().date().optional(),
  sex: z.enum(["male", "female"]).optional(),
  addressGovernorate: z.string().trim().max(100).optional(),
});

export const updateDonorSchema = createDonorSchema
  .omit({ nationalId: true })
  .partial()
  .refine((value) => Object.values(value).some((entry) => entry !== undefined));

export const createVisitSchema = z.object({
  donorId: z.string().uuid(),
});

export const consentSchema = z.object({
  type: z.enum(["donation", "testing_notification"]),
  formVersion: z.string().trim().min(1).max(50),
});

export const assessmentSchema = z.object({
  questionnaireVersion: z.string().trim().min(1).max(50),
  answers: z.array(
    z.object({
      questionId: z.string().trim().min(1).max(100),
      answer: z.unknown(),
    }),
  ),
  systolic: z.number().min(1).max(300).optional(),
  diastolic: z.number().min(1).max(200).optional(),
  pulse: z.number().min(1).max(250).optional(),
  temperatureC: z.number().min(25).max(45).optional(),
  weightKg: z.number().min(1).max(500).optional(),
  hbGdl: z.number().min(1).max(25).optional(),
  glucoseMgDl: z.number().min(1).max(1000).optional(),
  glucoseContext: z.enum(["fasting", "random"]).optional(),
});

export const donorDecisionSchema = z.object({
  decision: z.enum(["accepted", "deferred"]),
  medicalReasonCode: z.string().trim().min(1).max(100).optional(),
  deferredUntil: z.string().datetime().optional(),
});

export const createDonationSchema = z.object({
  visitId: z.string().uuid(),
  unitNumber: z.string().trim().min(1).max(100),
  expiryAt: z.string().datetime(),
  responsiblePhysicianId: z.string().uuid(),
  bagType: z.string().trim().max(100).optional(),
  anticoagulantSolution: z.string().trim().max(100).optional(),
  lotNo: z.string().trim().max(100).optional(),
});

export type CreateDonorInput = z.infer<typeof createDonorSchema>;
export type UpdateDonorInput = z.infer<typeof updateDonorSchema>;
export type AssessmentInput = z.infer<typeof assessmentSchema>;
export type DonorDecisionInput = z.infer<typeof donorDecisionSchema>;
export type CreateDonationInput = z.infer<typeof createDonationSchema>;
