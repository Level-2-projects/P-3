import crypto from "node:crypto";
import type { Request, Response } from "express";
import { DonorError } from "./errors.js";
import {
  assessmentSchema,
  consentSchema,
  createDonationSchema,
  createDonorSchema,
  createVisitSchema,
  donorDecisionSchema,
  donorLookupSchema,
  updateDonorSchema,
} from "./schema.js";
import * as service from "./service.js";

function getRequestId(request: Request): string {
  const requestId = request.header("x-request-id")?.trim();
  return requestId && requestId.length <= 100 ? requestId : crypto.randomUUID();
}

function handleError(error: unknown, response: Response): boolean {
  if (!(error instanceof DonorError)) {
    return false;
  }
  response.status(error.status).json({
    error: {
      code: error.code,
      message: error.message,
    },
  });
  return true;
}

function invalidInput(response: Response, message: string): void {
  response.status(400).json({
    error: { code: "INVALID_INPUT", message },
  });
}

export async function lookupDonorController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = donorLookupSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid donor lookup data");
    return;
  }
  try {
    const result = await service.lookupDonor({
      actor: request.user!,
      nationalId: parsed.data.nationalId,
      requestId: getRequestId(request),
    });
    response.status(200).json({
      ...result,
      donorId: result.donor?.id,
      fullName: result.donor?.fullName,
      fitness: result.registry?.fitness,
      deferredUntil: result.registry?.deferredUntil ?? null,
      lastDonationAt: result.registry?.lastDonationAt ?? null,
    });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function createDonorController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createDonorSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid donor data");
    return;
  }
  try {
    const donor = await service.createDonor({
      actor: request.user!,
      data: parsed.data,
      requestId: getRequestId(request),
    });
    response.status(201).json({ id: donor.id, donor });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function updateDonorController(
  request: Request,
  response: Response,
): Promise<void> {
  const donorId = request.params.id;
  if (typeof donorId !== "string") {
    invalidInput(response, "Invalid donor id");
    return;
  }
  const parsed = updateDonorSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid donor data");
    return;
  }
  try {
    const donor = await service.updateDonor({
      actor: request.user!,
      donorId,
      data: parsed.data,
      requestId: getRequestId(request),
    });
    response.status(200).json({ donor });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function createVisitController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createVisitSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid visit data");
    return;
  }
  try {
    const result = await service.createVisit({
      actor: request.user!,
      donorId: parsed.data.donorId,
      requestId: getRequestId(request),
    });
    response.status(201).json({ ...result, id: result.visit.id });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function recordConsentController(
  request: Request,
  response: Response,
): Promise<void> {
  const visitId = request.params.id;
  if (typeof visitId !== "string") {
    invalidInput(response, "Invalid visit id");
    return;
  }
  const parsed = consentSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid consent data");
    return;
  }
  try {
    const consent = await service.recordConsent({
      actor: request.user!,
      visitId,
      ...parsed.data,
      requestId: getRequestId(request),
    });
    response.status(201).json({ consent });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function recordAssessmentController(
  request: Request,
  response: Response,
): Promise<void> {
  const visitId = request.params.id;
  if (typeof visitId !== "string") {
    invalidInput(response, "Invalid visit id");
    return;
  }
  const parsed = assessmentSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid assessment data");
    return;
  }
  try {
    const assessment = await service.recordAssessment({
      actor: request.user!,
      visitId,
      data: parsed.data,
      requestId: getRequestId(request),
    });
    response.status(201).json({ assessment });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function decideVisitController(
  request: Request,
  response: Response,
): Promise<void> {
  const visitId = request.params.id;
  if (typeof visitId !== "string") {
    invalidInput(response, "Invalid visit id");
    return;
  }
  const parsed = donorDecisionSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid donor decision");
    return;
  }
  try {
    const assessment = await service.decideVisit({
      actor: request.user!,
      visitId,
      data: parsed.data,
      requestId: getRequestId(request),
    });
    response.status(200).json({ assessment });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function recordDonationController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createDonationSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid donation data");
    return;
  }
  try {
    const result = await service.recordDonation({
      actor: request.user!,
      data: parsed.data,
      requestId: getRequestId(request),
    });
    response.status(201).json(result);
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}


export async function listVisitsController(request: Request, response: Response): Promise<void> {
  const status = request.query.status;
  if (status !== "screening" && status !== "accepted") return invalidInput(response, "Invalid status");
  response.status(200).json({ items: await service.listVisits(request.user!, status) });
}