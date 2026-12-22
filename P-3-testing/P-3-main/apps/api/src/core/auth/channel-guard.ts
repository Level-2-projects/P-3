import type { NextFunction, Request, Response } from "express";

/**
 * SAD 10.1 / invariant I12: calls that carry `X-Channel: chatbot` may only
 * use this GET allow-list. Everything else is rejected with
 * 403 CHANNEL_NOT_ALLOWED before any auth or role check, so the chatbot can
 * never write data or read identity views (donor/patient lookup, patient
 * identity), whatever role the forwarded session has.
 */
const CHATBOT_GET_ALLOW_LIST: readonly RegExp[] = [
  /^\/me$/,
  /^\/requests$/,
  /^\/requests\/[^/]+$/,
  /^\/inbox\/requests$/,
  /^\/inventory$/,
  /^\/inventory\/expired$/,
  /^\/public\/centers$/,
];

export function isChatbotAllowed(method: string, path: string): boolean {
  return (
    method === "GET" &&
    CHATBOT_GET_ALLOW_LIST.some((pattern) => pattern.test(path))
  );
}

export function channelGuard(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const channel = request.header("x-channel");
  if (channel !== "chatbot" || isChatbotAllowed(request.method, request.path)) {
    next();
    return;
  }
  response.status(403).json({
    error: {
      code: "CHANNEL_NOT_ALLOWED",
      message: "This endpoint is not available to the chatbot channel",
    },
  });
}
