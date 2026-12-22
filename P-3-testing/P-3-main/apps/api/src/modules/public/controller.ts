import type { Request, Response } from "express";
import { listPublicCenters } from "./service.js";
import { publicCenterQuerySchema } from "./schema.js";

export async function listPublicCentersController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = publicCenterQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid center filters" },
    });
    return;
  }

  response.status(200).json(await listPublicCenters(parsed.data));
}
