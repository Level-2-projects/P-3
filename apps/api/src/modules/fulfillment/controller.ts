import crypto from "node:crypto";
import type { Request, Response } from "express";
import { FulfillmentError } from "./errors.js";
import {
  crossmatchReviewSchema,
  crossmatchSchema,
  offerListSchema,
  paperVerificationSchema,
  patientSampleSchema,
  typingReviewSchema,
  typingSchema,
  uuidSchema,
} from "./schema.js";
import * as service from "./service.js";

function getRequestId(request: Request): string {
  const value = request.header("x-request-id")?.trim();
  return value && value.length <= 100 ? value : crypto.randomUUID();
}

function fail(error: unknown, response: Response): boolean {
  if (!(error instanceof FulfillmentError)) return false;
  response.status(error.status).json({
    error: { code: error.code, message: error.message },
  });
  return true;
}

function invalid(response: Response, message: string): void {
  response.status(400).json({ error: { code: "INVALID_INPUT", message } });
}

function parsedUuid(value: unknown): string | null {
  const parsed = uuidSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export async function listOffersController(request: Request, response: Response) {
  const query = offerListSchema.safeParse(request.query);
  if (!query.success) return invalid(response, "Invalid offers query");
  try {
    response.status(200).json(await service.listOffers(request.user!, query.data));
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function approveOfferController(request: Request, response: Response) {
  const offerId = parsedUuid(request.params.id);
  if (!offerId) return invalid(response, "Invalid offer id");
  try {
    const offer = await service.approveOffer({
      actor: request.user!,
      offerId,
      requestId: getRequestId(request),
    });
    response.status(200).json({ offer });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function verifyPaperController(request: Request, response: Response) {
  const offerId = parsedUuid(request.params.id);
  const data = paperVerificationSchema.safeParse(request.body ?? {});
  if (!offerId || !data.success) return invalid(response, "Invalid paper verification");
  try {
    response.status(200).json({
      result: await service.verifyPaper({
        actor: request.user!,
        offerId,
        data: data.data,
        requestId: getRequestId(request),
      }),
    });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function receivePatientSampleController(
  request: Request,
  response: Response,
) {
  const offerId = parsedUuid(request.params.id);
  const data = patientSampleSchema.safeParse(request.body);
  if (!offerId || !data.success) return invalid(response, "Invalid patient sample");
  try {
    response.status(201).json({
      sample: await service.receivePatientSample({
        actor: request.user!,
        offerId,
        data: data.data,
        requestId: getRequestId(request),
      }),
    });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function patientIdentityController(request: Request, response: Response) {
  const offerId = parsedUuid(request.params.id);
  if (!offerId) return invalid(response, "Invalid offer id");
  try {
    response.status(200).json({
      patient: await service.getPatientIdentity({
        actor: request.user!,
        offerId,
        requestId: getRequestId(request),
      }),
    });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function recordTypingController(request: Request, response: Response) {
  const sampleId = parsedUuid(request.params.id);
  const data = typingSchema.safeParse(request.body);
  if (!sampleId || !data.success) return invalid(response, "Invalid sample typing");
  try {
    response.status(201).json({
      sample: await service.recordTyping({
        actor: request.user!,
        sampleId,
        data: data.data,
        requestId: getRequestId(request),
      }),
    });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function reviewTypingController(request: Request, response: Response) {
  const sampleId = parsedUuid(request.params.id);
  const data = typingReviewSchema.safeParse(request.body);
  if (!sampleId || !data.success) return invalid(response, "Invalid typing review");
  try {
    response.status(201).json({
      sample: await service.reviewTyping({
        actor: request.user!,
        sampleId,
        data: data.data,
        requestId: getRequestId(request),
      }),
    });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function recordCrossmatchController(
  request: Request,
  response: Response,
) {
  const reservationId = parsedUuid(request.params.id);
  const data = crossmatchSchema.safeParse(request.body);
  if (!reservationId || !data.success) return invalid(response, "Invalid crossmatch");
  try {
    response.status(201).json({
      crossmatch: await service.recordCrossmatch({
        actor: request.user!,
        reservationId,
        data: data.data,
        requestId: getRequestId(request),
      }),
    });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function reviewCrossmatchController(
  request: Request,
  response: Response,
) {
  const crossmatchId = parsedUuid(request.params.id);
  const data = crossmatchReviewSchema.safeParse(request.body);
  if (!crossmatchId || !data.success) return invalid(response, "Invalid crossmatch review");
  try {
    response.status(201).json({
      crossmatch: await service.reviewCrossmatch({
        actor: request.user!,
        crossmatchId,
        data: data.data,
        requestId: getRequestId(request),
      }),
    });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function listCrossmatchesController(
  request: Request,
  response: Response,
) {
  try {
    response.status(200).json({ items: await service.listCrossmatches(request.user!) });
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}

export async function requestFormController(request: Request, response: Response) {
  const requestId = parsedUuid(request.params.id);
  if (!requestId) return invalid(response, "Invalid request id");
  try {
    const html = await service.renderRequestForm({
      actor: request.user!,
      requestId,
      requestTraceId: getRequestId(request),
    });
    response.status(200).type("html").send(html);
  } catch (error) {
    if (!fail(error, response)) throw error;
  }
}
