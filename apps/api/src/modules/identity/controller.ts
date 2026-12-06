import crypto from "node:crypto";
import type { Request, Response } from "express";

import {
  getSessionToken,
  setSessionCookie,
  clearSessionCookie,
} from "../../core/auth/session-cookie.js";
import { hashUserAgent } from "../../core/auth/session-token.js";
import { revokeSession } from "../../core/auth/session-service.js";
import { LoginError, type LoginErrorCode } from "./errors.js";
import { loginSchema } from "./schema.js";
import { loginUser } from "./service.js";

function getRequestId(request: Request): string {
  const requestId = request.header("x-request-id");

  return requestId && requestId.length > 0 ? requestId : crypto.randomUUID();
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
