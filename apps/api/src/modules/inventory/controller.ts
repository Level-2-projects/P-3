import crypto from "node:crypto";
import type { Request, Response } from "express";
import { InventoryError } from "./errors.js";
import {
  createTemperatureLogSchema,
  inventoryQuerySchema,
  temperatureLogQuerySchema,
  unitEvaluationSchema,
  unitRemovalSchema,
  uuidParamSchema,
} from "./schema.js";
import * as service from "./service.js";

function handleError(error: unknown, response: Response): boolean {
  if (!(error instanceof InventoryError)) {
    return false;
  }
  response.status(error.status).json({
    error: { code: error.code, message: error.message },
  });
  return true;
}

function invalidInput(response: Response, message: string): void {
  response.status(400).json({
    error: { code: "INVALID_INPUT", message },
  });
}

function requestId(request: Request): string {
  const value = request.header("x-request-id")?.trim();
  return value && value.length <= 100 ? value : crypto.randomUUID();
}

export async function getUnitByNumberController(
  request: Request,
  response: Response,
): Promise<void> {
  const unitNumber = request.params.code;
  if (typeof unitNumber !== "string") {
    invalidInput(response, "Invalid unit number");
    return;
  }
  try {
    const unit = await service.getUnitByNumber(request.user!, unitNumber);
    response.status(200).json({ unit });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function listDonationUnitsController(
  request: Request,
  response: Response,
): Promise<void> {
  const donationId = request.params.id;
  if (typeof donationId !== "string") {
    invalidInput(response, "Invalid donation id");
    return;
  }
  try {
    const units = await service.listDonationUnits(request.user!, donationId);
    response.status(200).json({ units });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function listInventoryController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = inventoryQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    invalidInput(response, "Invalid inventory query");
    return;
  }
  try {
    response.status(200).json(
      await service.listInventory(request.user!, parsed.data),
    );
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function listExpiredUnitsController(
  request: Request,
  response: Response,
): Promise<void> {
  try {
    const items = await service.listExpiredUnits(request.user!);
    response.status(200).json({ items });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function createTemperatureLogController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createTemperatureLogSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid temperature log data");
    return;
  }
  try {
    const log = await service.createTemperatureLog({
      actor: request.user!,
      data: parsed.data,
    });
    response.status(201).json({ log });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function listTemperatureLogsController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = temperatureLogQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    invalidInput(response, "Invalid temperature log query");
    return;
  }
  try {
    response.status(200).json(
      await service.listTemperatureLogs({
        actor: request.user!,
        query: parsed.data,
      }),
    );
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function removeUnitController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsedUnitId = uuidParamSchema.safeParse(request.params.id);
  const parsed = unitRemovalSchema.safeParse(request.body);
  if (!parsedUnitId.success || !parsed.success) {
    invalidInput(response, "Invalid unit removal data");
    return;
  }
  try {
    const result = await service.removeUnit({
      actor: request.user!,
      unitId: parsedUnitId.data,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(200).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function evaluateUnitController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsedUnitId = uuidParamSchema.safeParse(request.params.id);
  const parsed = unitEvaluationSchema.safeParse(request.body);
  if (!parsedUnitId.success || !parsed.success) {
    invalidInput(response, "Invalid unit evaluation data");
    return;
  }
  try {
    const result = await service.evaluateUnit({
      actor: request.user!,
      unitId: parsedUnitId.data,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(201).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}
