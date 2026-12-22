import crypto from "node:crypto";
import type { Request, Response } from "express";

import {
  InvalidRequestCursorError,
  OfferError,
  RequestNotFoundError,
} from "./errors.js";
import {
  createOfferSchema,
  createRequestSchema,
  inboxQuerySchema,
  patientLookupSchema,
  requestListQuerySchema,
} from "./schema.js";
import {
  cancelRequest,
  createOffer,
  createRequest,
  getRequestById,
  listInboxRequests,
  listRequests,
  lookupPatient,
} from "./service.js";

function getRequestId(request: Request): string {
  const requestId = request.header("x-request-id");
  return requestId && requestId.length > 0 ? requestId : crypto.randomUUID();
}

export async function createRequestController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createRequestSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid request data",
      },
    });
    return;
  }

  const bloodRequest = await createRequest({
    data: parsed.data,
    actor: request.user!,
    requestId: getRequestId(request),
  });

  response.status(201).json({ ...bloodRequest, request: bloodRequest });
}


export async function listRequestsController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = requestListQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid request list query" },
    });
    return;
  }

  try {
    const result = await listRequests({
      actor: request.user!,
      query: parsed.data,
    });
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof InvalidRequestCursorError) {
      response.status(400).json({
        error: { code: "INVALID_CURSOR", message: "Invalid request cursor" },
      });
      return;
    }
    throw error;
  }
}

export async function listInboxRequestsController(
  request: Request,
  response: Response,
): Promise<void> {
  const centerId = request.user!.centerId;
  if (!centerId) {
    response.status(403).json({
      error: {
        code: "CENTER_NOT_ASSIGNED",
        message: "A blood center must be assigned to this account",
      },
    });
    return;
  }

  const parsed = inboxQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid inbox query" },
    });
    return;
  }

  try {
    const result = await listInboxRequests({
      centerId,
      query: parsed.data,
    });
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof InvalidRequestCursorError) {
      response.status(400).json({
        error: { code: "INVALID_CURSOR", message: "Invalid inbox cursor" },
      });
      return;
    }
    throw error;
  }
}

export async function createOfferController(
  request: Request,
  response: Response,
): Promise<void> {
  const requestId = request.params.id;
  if (typeof requestId !== "string") {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid request id",
      },
    });
    return;
  }

  const centerId = request.user!.centerId;
  if (!centerId) {
    response.status(403).json({
      error: {
        code: "CENTER_NOT_ASSIGNED",
        message: "A blood center must be assigned to this account",
      },
    });
    return;
  }

  const idempotencyKey = request.header("Idempotency-Key")?.trim();
  if (!idempotencyKey || idempotencyKey.length > 255) {
    response.status(400).json({
      error: {
        code: "INVALID_IDEMPOTENCY_KEY",
        message: "A valid Idempotency-Key header is required",
      },
    });
    return;
  }

  const parsed = createOfferSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid offer data",
      },
    });
    return;
  }

  const requestHash = crypto
    .createHash("sha256")
    .update(JSON.stringify({ requestId, data: parsed.data }))
    .digest("hex");

  try {
    const result = await createOffer({
      requestId,
      centerId,
      actor: request.user!,
      data: parsed.data,
      idempotencyKey,
      requestHash,
      requestTraceId: getRequestId(request),
    });

    response.status(201).json(result);
  } catch (error) {
    if (error instanceof OfferError) {
      response.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }

    throw error;
  }
}

export async function getRequestByIdController(request:Request,response:Response):
Promise<void>{

  const requestId = request.params.id;
  if (typeof requestId !== "string") {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid request id",
      },
    });
    return;
  }

  try {
    const bloodRequest = await getRequestById({
      actor: request.user!,
      requestId,
    });
    response.status(200).json({ ...bloodRequest, request: bloodRequest });
  } catch (error) {
    if (error instanceof RequestNotFoundError) {
      response.status(404).json({
        error: {
          code: "REQUEST_NOT_FOUND",
          message: "Request not found",
        },
      });
      return;
    }

    throw error;
  }
}
export async function cancelRequestController(request:Request,response:Response):
Promise<void>{
  const requestId = request.params.id;
  if (typeof requestId !== "string") {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid request id",
      },
    });
    return;
  }

  try {
    const bloodRequest = await cancelRequest({
      actor: request.user!,
      requestId,
      requestTraceId: getRequestId(request),
    });
    response.status(200).json({ request: bloodRequest });
  } catch (error) {
    if (error instanceof RequestNotFoundError) {
      response.status(404).json({
        error: {
          code: "REQUEST_NOT_FOUND",
          message: "Request not found",
        },
      });
      return;
    }
    throw error;
  }
}

export async function lookupPatientController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = patientLookupSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid patient lookup data",
      },
    });
    return;
  }

  const patient = await lookupPatient({
    actor: request.user!,
    nationalId: parsed.data.nationalId,
    requestId: getRequestId(request),
  });

  response.status(200).json({
    found: patient !== null,
    patient,
    ...(patient ? {
      fullName: patient.fullName,
      address: patient.address ?? undefined,
    } : {}),
  });
}