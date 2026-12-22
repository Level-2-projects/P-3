import { z } from "zod";
import { unitStatusEnum } from "../../core/db/schema/index.js";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const uuidParamSchema = z.string().uuid();

export const inventoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().uuid().optional(),
  group: z.enum(bloodGroups).optional(),
  component: z.string().trim().min(1).max(100).optional(),
  status: z.enum(unitStatusEnum.enumValues).optional(),
  expiring_within_days: z.coerce.number().int().min(1).max(365).optional(),
});

export const temperatureLogQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().uuid().optional(),
});

export const createTemperatureLogSchema = z.object({
  deviceLabel: z.string().trim().min(1).max(100),
  recordedAt: z.string().datetime().optional(),
  valueC: z.number().min(-100).max(100),
  actionTaken: z.string().trim().max(1000).optional(),
});

export const unitRemovalSchema = z.object({
  reasonCode: z.string().trim().min(1).max(100),
  note: z.string().trim().max(1000).optional(),
});

export const unitEvaluationSchema = z.object({
  outcome: z.enum(["pass", "fail", "discard"]),
  reasonCode: z.string().trim().min(1).max(100),
  note: z.string().trim().max(1000).optional(),
});

export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;
export type TemperatureLogQuery = z.infer<typeof temperatureLogQuerySchema>;
export type CreateTemperatureLogInput = z.infer<
  typeof createTemperatureLogSchema
>;
export type UnitRemovalInput = z.infer<typeof unitRemovalSchema>;
export type UnitEvaluationInput = z.infer<typeof unitEvaluationSchema>;
