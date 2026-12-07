import { z } from "zod"; // commonly used btw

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
    .max(15),
});

export type LoginInput = z.infer<typeof loginSchema>;


