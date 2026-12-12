import type { Request, Response } from "express";
import { InvalidAuditCursorError } from "./service.js";
import { auditQuerySchema } from "./schema.js";
import { listAuditEvents } from "./service.js";

export async function listAuditEventsController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = auditQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "INVALID_INPUT",
        message: "Invalid audit filters",
      },
    });
    return;
  }

  try {
    response.status(200).json(await listAuditEvents(parsed.data));
  } catch (error) {
    if (error instanceof InvalidAuditCursorError) {
      response.status(400).json({
        error: {
          code: "INVALID_CURSOR",
          message: "Audit cursor is invalid",
        },
      });
      return;
    }
    throw error;
  }
}
