import crypto from "node:crypto";
import type { Request, Response } from "express";
import { PolicyError } from "./errors.js";
import {
  policyDraftListQuerySchema,
  policyDraftSchema,
  policySignoffSchema,
} from "./schema.js";
import {
  approvePolicyDraft,
  createPolicyDraft,
  getActivePolicy,
  listPolicyDrafts,
  signoffPolicyDraft,
} from "./service.js";

function requestId(request: Request): string {
  return request.header("x-request-id") || crypto.randomUUID();
}

function sendPolicyError(error: unknown, response: Response): boolean {
  if (!(error instanceof PolicyError)) return false;
  response.status(error.status).json({
    error: {
      code: error.code,
      message: error.message,
    },
  });
  return true;
}

export async function getActivePolicyController(
  _request: Request,
  response: Response,
): Promise<void> {
  const policy = await getActivePolicy();
  if (!policy) {
    response.status(404).json({
      error: {
        code: "ACTIVE_POLICY_NOT_FOUND",
        message: "No active policy exists",
      },
    });
    return;
  }
  response.status(200).json(policy);
}

export async function listPolicyDraftsController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = policyDraftListQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid list limit" },
    });
    return;
  }

  const items = await listPolicyDrafts(parsed.data.limit);
  response.status(200).json({
    items,
    total: items.length,
    nextCursor: null,
  });
}

export async function createPolicyDraftController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = policyDraftSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid policy draft" },
    });
    return;
  }

  try {
    const result = await createPolicyDraft({
      actor: request.user!,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(201).json(result);
  } catch (error) {
    if (sendPolicyError(error, response)) return;
    throw error;
  }
}

export async function approvePolicyDraftController(
  request: Request,
  response: Response,
): Promise<void> {
  const versionId = request.params.id;
  if (typeof versionId !== "string") {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid policy id" },
    });
    return;
  }

  try {
    const version = await approvePolicyDraft({
      versionId,
      actor: request.user!,
      requestId: requestId(request),
    });
    response.status(200).json({ version });
  } catch (error) {
    if (sendPolicyError(error, response)) return;
    throw error;
  }
}

export async function signoffPolicyDraftController(
  request: Request,
  response: Response,
): Promise<void> {
  const versionId = request.params.id;
  if (typeof versionId !== "string") {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid policy id" },
    });
    return;
  }

  const parsed = policySignoffSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid clinical sign-off" },
    });
    return;
  }

  try {
    const version = await signoffPolicyDraft({
      versionId,
      actor: request.user!,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(200).json({ version });
  } catch (error) {
    if (sendPolicyError(error, response)) return;
    throw error;
  }
}
