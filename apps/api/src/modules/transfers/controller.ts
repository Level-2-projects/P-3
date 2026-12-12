import crypto from "node:crypto";
import type { Request, Response } from "express";
import { TransferError } from "./errors.js";
import {
  documentTypeSchema,
  handoverSchema,
  receiveSchema,
  recallSchema,
  returnSchema,
  uuidSchema,
} from "./schema.js";
import * as service from "./service.js";

function requestId(request: Request): string {
  const value = request.header("x-request-id")?.trim();
  return value && value.length <= 100 ? value : crypto.randomUUID();
}

function invalidInput(response: Response, message: string): void {
  response.status(400).json({ error: { code: "INVALID_INPUT", message } });
}

function handleError(error: unknown, response: Response): boolean {
  if (!(error instanceof TransferError)) return false;
  response.status(error.status).json({
    error: { code: error.code, message: error.message },
  });
  return true;
}

function parseId(request: Request, response: Response): string | null {
  const parsed = uuidSchema.safeParse(request.params.id);
  if (!parsed.success) {
    invalidInput(response, "Invalid id");
    return null;
  }
  return parsed.data;
}

export async function issueOfferController(
  request: Request,
  response: Response,
): Promise<void> {
  const offerId = parseId(request, response);
  if (!offerId) return;
  try {
    const result = await service.issueOffer({
      actor: request.user!,
      offerId,
      requestId: requestId(request),
    });
    response.status(201).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function dispatchOfferController(
  request: Request,
  response: Response,
): Promise<void> {
  const offerId = parseId(request, response);
  if (!offerId) return;
  try {
    const result = await service.dispatchOffer({
      actor: request.user!,
      offerId,
      requestId: requestId(request),
    });
    response.status(200).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function handoverOfferController(
  request: Request,
  response: Response,
): Promise<void> {
  const offerId = parseId(request, response);
  if (!offerId) return;
  const parsed = handoverSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid handover details");
    return;
  }
  try {
    const result = await service.handoverOffer({
      actor: request.user!,
      offerId,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(201).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function receiveTransferItemController(
  request: Request,
  response: Response,
): Promise<void> {
  const transferItemId = parseId(request, response);
  if (!transferItemId) return;
  const parsed = receiveSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid receipt details");
    return;
  }
  try {
    const result = await service.receiveTransferItem({
      actor: request.user!,
      transferItemId,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(200).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function returnTransferItemController(
  request: Request,
  response: Response,
): Promise<void> {
  const transferItemId = parseId(request, response);
  if (!transferItemId) return;
  const parsed = returnSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid return details");
    return;
  }
  try {
    const result = await service.returnTransferItem({
      actor: request.user!,
      transferItemId,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(200).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function recallDonationController(
  request: Request,
  response: Response,
): Promise<void> {
  const donationId = parseId(request, response);
  if (!donationId) return;
  const parsed = recallSchema.safeParse(request.body);
  if (!parsed.success) {
    invalidInput(response, "Invalid recall details");
    return;
  }
  const key = request.header("idempotency-key")?.trim();
  if (!key || key.length > 255) {
    invalidInput(response, "A valid Idempotency-Key header is required");
    return;
  }
  try {
    const result = await service.recallDonation({
      actor: request.user!,
      donationId,
      data: parsed.data,
      idempotencyKey: key,
      requestId: requestId(request),
    });
    response.status(200).json({ result });
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}

export async function renderDocumentController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsedType = documentTypeSchema.safeParse(request.params.docType);
  const parsedId = uuidSchema.safeParse(request.params.entityId);
  if (!parsedType.success || !parsedId.success) {
    invalidInput(response, "Invalid document type or entity id");
    return;
  }
  try {
    const html = await service.renderDocument({
      actor: request.user!,
      docType: parsedType.data,
      entityId: parsedId.data,
      requestId: requestId(request),
    });
    response
      .status(200)
      .set("Content-Type", "text/html; charset=utf-8")
      .set("Cache-Control", "no-store")
      .send(html);
  } catch (error) {
    if (!handleError(error, response)) throw error;
  }
}
