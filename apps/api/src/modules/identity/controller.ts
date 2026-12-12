import crypto from "node:crypto";
import type { Request, Response } from "express";
import {
  createCenter,
  createCenterLicense,
  createInstitution,
  createUser,
  getAuditEvents,
  listCenterLicenses,
  listCenters,
  listInstitutions,
  listUsers,
  updateUserStatus,
} from "./service.js";


import {
  loginSchema,
  createInstitutionSchema,
  createUserSchema,
  createCenterSchema,
  createCenterLicenseSchema,
  updateUserStatusSchema,
} from "./schema.js";
import {
  getSessionToken,
  setSessionCookie,
  clearSessionCookie,
} from "../../core/auth/session-cookie.js";
import { hashUserAgent } from "../../core/auth/session-token.js";
import { revokeSession } from "../../core/auth/session-service.js";
import {
  CreateCenterError,
  CreateUserError,
  IdentityConflictError,
  LoginError,
  type LoginErrorCode,
} from "./errors.js";
import { loginUser } from "./service.js";

function getRequestId(request: Request): string {
  const requestId = request.header("x-request-id");

  return requestId && requestId.length > 0 ? requestId : crypto.randomUUID();
}

function getListLimit(request: Request, response: Response): number | null {
  const raw = request.query.limit;
  if (raw === undefined) {
    return 100;
  }

  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid limit" },
    });
    return null;
  }

  const limit = Number(raw);
  if (!Number.isSafeInteger(limit) || limit < 1) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid limit" },
    });
    return null;
  }

  return Math.min(limit, 100);
}

function getLoginErrorResponse(code: LoginErrorCode) {
  switch (code) {
    case "ACCOUNT_INACTIVE":
      return {
        status: 403,
        message: "This account is not active",
      };

    case "ACCOUNT_LOCKED":
      return {
        status: 423,
        message: "Account is temporarily locked",
      };

    default:
      return {
        status: 401,
        message: "Email or password is incorrect",
      };
  }
}

export async function loginController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = loginSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid email or password",
      },
    });
    return;
  }

  try {
    const result = await loginUser({
      credentials: parsed.data,
      requestId: getRequestId(request),
      ip: request.ip,
      userAgentHash: hashUserAgent(request.get("user-agent") || "",process.env.SESSION_SECRET||""),
    });

    setSessionCookie(response, result.session.token, result.session.expiresAt);

    response.status(200).json({
      user: {
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
        institutionId: result.user.institutionId,
        centerId: result.user.centerId,
      },
    });
  } catch (error) {
    if (error instanceof LoginError) {
      const result = getLoginErrorResponse(error.code);

      response.status(result.status).json({
        error: {
          code: error.code,
          message: result.message,
        },
      });
      return;
    }

    throw error;
  }
}

export async function logoutController(
  request: Request,
  response: Response,
): Promise<void> {
  const token = getSessionToken(request.headers.cookie);

  if (token) {
    await revokeSession(token);
  }

  clearSessionCookie(response);
  response.status(204).send();
}
export async function meController(
  request: Request,
  response: Response,
): Promise<void> {
  const user = request.user!;

  response.status(200).json({
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      institutionId: user.institutionId,
      centerId: user.centerId,
    },
  });
}

export async function createInstitutionController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createInstitutionSchema.safeParse(request.body);

  //مؤسسه مش تمام

  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid institution data",
      },
    });
    return;
  }

  const institution = await createInstitution({
    data: parsed.data,
    actor: request.user!,
    requestId: getRequestId(request),
  });

  response.status(201).json({ institution });
}

export async function createUserController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createUserSchema.safeParse(request.body);
   if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid user data",
      },
    });
    return;
  }

  try {
    const user = await createUser({
      data: parsed.data,
      actor: request.user!,
      requestId: getRequestId(request),
    });

    response.status(201).json({ user });
  } catch (error) {
    if (error instanceof CreateUserError) {
      const status =
        error.code === "EMAIL_TAKEN"
          ? 409
          : error.code === "FORBIDDEN_INSTITUTION" ||
              error.code === "CENTER_INSTITUTION_MISMATCH"
            ? 403
            : 404;
      response.status(status).json({
        error: {
          code: error.code,
          message:
            error.code === "EMAIL_TAKEN"
              ? "Email is already registered"
              : error.code === "FORBIDDEN_INSTITUTION" ||
                  error.code === "CENTER_INSTITUTION_MISMATCH"
                ? "The resource is outside your institution"
                : "Institution or center not found",
        },
      });
      return;
    }
    throw error;
  }
}
  //-----------------------------------------------------------------------------------------------
  export async function getAuditEventsController(request: Request, response: Response): 
  Promise<void> {

  const auditEvents = await getAuditEvents();
  
  response.status(200).json({ auditEvents });

  }
  //------------------------------------------------------------------------------------------------------

  export async function createCenterController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createCenterSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid center data",
      },
    });
    return;
  }

  try {
    const center = await createCenter({
      data: parsed.data,
      actor: request.user!,
      requestId: getRequestId(request),
    });

    response.status(201).json({ center });
  } catch (error) {
    if (error instanceof CreateCenterError) {
      response.status(400).json({
        error: {
          code: error.code,
          message: "Institution not found",
        },
      });
      return;
    }

    throw error;
  }
}

  export async function createCenterLicenseController(
    request: Request,
    response: Response,
  ): Promise<void> {
    const centerId = request.params.id;
    if (typeof centerId !== "string") {
      response.status(400).json({
        error: { code: "INVALID_INPUT", message: "Invalid center id" },
      });
      return;
    }

    const parsed = createCenterLicenseSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        error: { code: "INVALID_INPUT", message: "Invalid license data" },
      });
      return;
    }

    try {
      const license = await createCenterLicense({
        centerId,
        data: parsed.data,
        actor: request.user!,
        requestId: getRequestId(request),
      });

      if (!license) {
        response.status(404).json({
          error: { code: "CENTER_NOT_FOUND", message: "Center not found" },
        });
        return;
      }

      response.status(201).json({ license });
    } catch (error) {
      if (error instanceof IdentityConflictError) {
        response.status(409).json({
          error: { code: error.code, message: "License already exists" },
        });
        return;
      }
      throw error;
    }
  }

  export async function updateUserStatusController(
    request: Request,
    response: Response,
  ): Promise<void> {
    const userId = request.params.id;
    if (typeof userId !== "string") {
      response.status(400).json({
        error: { code: "INVALID_INPUT", message: "Invalid user id" },
      });
      return;
    }

    const parsed = updateUserStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        error: { code: "INVALID_INPUT", message: "Invalid user status" },
      });
      return;
    }

    try {
      const user = await updateUserStatus({
        userId,
        data: parsed.data,
        actor: request.user!,
        requestId: getRequestId(request),
      });

      if (!user) {
        response.status(404).json({
          error: { code: "USER_NOT_FOUND", message: "User not found" },
        });
        return;
      }

      response.status(200).json({ user });
    } catch (error) {
      if (error instanceof IdentityConflictError) {
        response.status(409).json({
          error: { code: error.code, message: "User status cannot be changed" },
        });
        return;
      }
      throw error;
    }
  }

  export async function listInstitutionsController(
    request: Request,
    response: Response,
  ): Promise<void> {
    const limit = getListLimit(request, response);
    if (limit === null) return;

    const items = await listInstitutions(limit);
    response.status(200).json({
      items,
      total: items.length,
      nextCursor: null,
    });
  }

  export async function listCentersController(
    request: Request,
    response: Response,
  ): Promise<void> {
    const limit = getListLimit(request, response);
    if (limit === null) return;

    const items = await listCenters({ actor: request.user!, limit });
    response.status(200).json({ items, total: items.length, nextCursor: null });
  }

  export async function listUsersController(
    request: Request,
    response: Response,
  ): Promise<void> {
    const limit = getListLimit(request, response);
    if (limit === null) return;

    const items = await listUsers({ actor: request.user!, limit });
    response.status(200).json({ items, total: items.length, nextCursor: null });
  }

  export async function listCenterLicensesController(
    request: Request,
    response: Response,
  ): Promise<void> {
    const centerId = request.params.id;
    if (typeof centerId !== "string") {
      response.status(400).json({
        error: { code: "INVALID_INPUT", message: "Invalid center id" },
      });
      return;
    }

    const licenses = await listCenterLicenses({
      actor: request.user!,
      centerId,
    });

    if (!licenses) {
      response.status(404).json({
        error: { code: "CENTER_NOT_FOUND", message: "Center not found" },
      });
      return;
    }

    response.status(200).json(licenses);
}

