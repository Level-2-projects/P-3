import { optional, z } from "zod"; // commonly used btw

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .max(255),

  password: z
    .string()
    .min(12)
    .max(200),
});
export const createInstitutionSchema = z.object({
  name: z.string().trim().min(2).max(255),
  kind: z.enum(["hospital", "university", "health_body"]),
  governorate: z.string().trim().max(100).optional(),
});

export const createUserSchema = z
  .object({
    institutionId: z.string().uuid(),
    centerId: z.string().uuid().optional(),
    role: z.enum([
      "treating_doctor",
      "center_physician",
      "blood_bank_manager",
      "lab_tech",
      "reception_nurse",
      "facility_admin",
    ]),
    email: z.string().trim().toLowerCase().email().max(255),
    password: z.string().min(12).max(200),
    professionalLicenseNo: z.string().trim().min(1).max(100).optional(),
  })
  .refine(
    (data) =>
      !["treating_doctor", "center_physician"].includes(data.role) ||
      !!data.professionalLicenseNo,
    {
      message: "Professional license number is required for doctors",
      path: ["professionalLicenseNo"],
    },
  );

export const createCenterSchema = z.object({
  name: z.string().trim().min(2).max(255),
  type: z.enum(["collection" , "storage"]),
  institutionId: z.uuid().nullable().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateInstitutionInput = z.infer<typeof createInstitutionSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof createUserSchema>;
export type CreateCenterInput = z.infer<typeof createCenterSchema>;