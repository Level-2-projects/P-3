import crypto from "node:crypto";
import type { Request, Response } from "express";
import { LabError } from "./errors.js";
import {
  labResultReviewSchema,
  labResultSchema,
  releaseApprovalSchema,
  unitDecisionSchema,
  uuidParamSchema,
} from "./schema.js";
import * as service from "./service.js";

function requestId(request: Request): string {
  const value = request.header("x-request-id")?.trim();
  return value && value.length <= 100 ? value : crypto.randomUUID();
}

export async function approveAndReleaseUnitController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsedUnitId = uuidParamSchema.safeParse(request.params.id);
  const parsed = releaseApprovalSchema.safeParse(request.body ?? {});
  if (!parsedUnitId.success || !parsed.success) {
    invalidInput(response, "Invalid release approval");
    return;
  }
  try {
    const result = await service.approveAndReleaseUnit({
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

export async function decideUnitController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsedUnitId = uuidParamSchema.safeParse(request.params.id);
  const parsed = unitDecisionSchema.safeParse(request.body);
  if (!parsedUnitId.success || !parsed.success) {
    invalidInput(response, "Invalid unit decision");
    return;
  }
  try {
    const result = await service.decideUnit({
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

function handleError(error: unknown, response: Response): boolean {
  if (!(error instanceof LabError)) {
    return false;
  }
  response.status(error.status).json({
    error: {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    },
  });
  return true;
}

function invalidInput(response: Response, message: string): void {
  response.status(400).json({
    error: { code: "INVALID_INPUT", message },
  });
}

export async function recordLabResultController(
  request: Request,
  response: Response,
): Promise<void> {
  const unitId = request.params.id;
  const parsedUnitId = uuidParamSchema.safeParse(unitId);
  if (!parsedUnitId.success) {
    invalidInput(response, "Invalid unit id");
    return;
  }
  const parsed = labResultSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid lab result");
    return;
  }
  try {
    const result = await service.recordLabResult({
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

export async function reviewLabResultController(
  request: Request,
  response: Response,
): Promise<void> {
  const resultId = request.params.id;
  const parsedResultId = uuidParamSchema.safeParse(resultId);
  if (!parsedResultId.success) {
    invalidInput(response, "Invalid result id");
    return;
  }
  const parsed = labResultReviewSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid lab result review");
    return;
  }
  try {
    const review = await service.reviewLabResult({
      actor: request.user!,
      resultId: parsedResultId.data,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(201).json({ review });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function listLabUnitsController(
  request: Request,
  response: Response,
): Promise<void> {
  try {
    const items = await service.listLabUnits(request.user!);
    response.status(200).json({ items });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function listTypingUnitsController(
  request: Request,
  response: Response,
): Promise<void> {
  try {
    const items = await service.listTypingUnits(request.user!);
    response.status(200).json({ items });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}
