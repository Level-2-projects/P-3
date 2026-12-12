import { z } from "zod";

export const publicCenterQuerySchema = z.object({
  governorate: z.string().trim().min(1).max(100).optional(),
  search: z.string().trim().max(100).optional(),
});

export type PublicCenterQuery = z.infer<typeof publicCenterQuerySchema>;
