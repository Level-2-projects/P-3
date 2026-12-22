import crypto from "node:crypto";
import type { Request, Response } from "express";
import { KbError } from "./errors.js";
import {
  createKbArticleSchema,
  kbListQuerySchema,
  kbReviewSchema,
} from "./schema.js";
import * as service from "./service.js";

function requestId(request: Request): string {
  return request.header("x-request-id") || crypto.randomUUID();
}

function sendKbError(error: unknown, response: Response): boolean {
  if (error instanceof KbError) {
    response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
    return true;
  }
  return false;
}

function articleId(request: Request): string | null {
  return typeof request.params.id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      request.params.id,
    )
    ? request.params.id
    : null;
}

export async function listKbController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = kbListQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid KB list query" },
    });
    return;
  }
  const result = await service.listArticles(parsed.data);
  response.status(200).json(result);
}

export async function listPublishedKbController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = kbListQuerySchema
    .omit({ status: true })
    .safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid KB list query" },
    });
    return;
  }
  const result = await service.listPublishedArticles(parsed.data.limit);
  response.status(200).json(
    result.items.map((article) => ({
      id: article.id,
      title: article.question,
      summary: article.answer,
      category: article.keywords[0] ?? "Knowledge",
      publishedAt: article.publishedAt,
    })),
  );
}

export async function createKbArticleController(
  request: Request,
  response: Response,
): Promise<void> {
  const parsed = createKbArticleSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid KB article" },
    });
    return;
  }

  try {
    const article = await service.createArticle({
      actor: request.user!,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(201).json(article);
  } catch (error) {
    if (sendKbError(error, response)) return;
    throw error;
  }
}

export async function submitKbArticleController(
  request: Request,
  response: Response,
): Promise<void> {
  const id = articleId(request);
  if (!id) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid KB article id" },
    });
    return;
  }

  try {
    const article = await service.submitArticle({
      articleId: id,
      actor: request.user!,
      requestId: requestId(request),
    });
    response.status(200).json(article);
  } catch (error) {
    if (sendKbError(error, response)) return;
    throw error;
  }
}

export async function reviewKbArticleController(
  request: Request,
  response: Response,
): Promise<void> {
  const id = articleId(request);
  if (!id) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid KB article id" },
    });
    return;
  }

  const parsed = kbReviewSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: "Invalid KB review" },
    });
    return;
  }

  try {
    const article = await service.reviewArticle({
      articleId: id,
      actor: request.user!,
      data: parsed.data,
      requestId: requestId(request),
    });
    response.status(200).json(article);
  } catch (error) {
    if (sendKbError(error, response)) return;
    throw error;
  }
}
