import crypto from "node:crypto";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import auditRoutes from "./modules/audit/routes.js";
import donorsRoutes from "./modules/donors/routes.js";
import fulfillmentRoutes from "./modules/fulfillment/routes.js";
import identityRoutes from "./modules/identity/routes.js";
import inventoryRoutes from "./modules/inventory/routes.js";
import kbRoutes from "./modules/kb/routes.js";
import labRoutes from "./modules/lab/routes.js";
import policyRoutes from "./modules/policy/routes.js";
import publicRoutes from "./modules/public/routes.js";
import requestsRoutes from "./modules/requests/routes.js";
import transfersRoutes from "./modules/transfers/routes.js";
import { channelGuard } from "./core/auth/channel-guard.js";
import { requireAuth } from "./core/auth/require-auth.js";
import { validatePatientDataProtectionConfig } from "./core/security/patient-data.js";

validatePatientDataProtectionConfig();

export const app = express();

app.use(
  cors({
    origin: "[REDACTED - internal address]",
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "Idempotency-Key",
      "X-Request-Id",
      "X-Channel",
    ],
  }),
);

app.use(express.json());
// SAD 10.1: the chatbot channel may only use a small GET allow-list.
app.use("/api/v1", channelGuard);
app.use("/api/v1", identityRoutes);
app.use("/api/v1", auditRoutes);
app.use("/api/v1", policyRoutes);
app.use("/api/v1", publicRoutes);
app.use("/api/v1", kbRoutes);
app.use("/api/v1", requireAuth, requestsRoutes);
app.use("/api/v1", requireAuth, fulfillmentRoutes);
app.use("/api/v1", requireAuth, donorsRoutes);
app.use("/api/v1", requireAuth, inventoryRoutes);
app.use("/api/v1", requireAuth, labRoutes);
app.use("/api/v1", requireAuth, transfersRoutes);

app.use("/api/v1", (_request, response) => {
  response.status(404).json({
    error: { code: "NOT_FOUND", message: "Endpoint not found" },
  });
});

const errorHandler: ErrorRequestHandler = (error, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  const suppliedId = request.header("x-request-id") ?? "";
  const requestId = /^[A-Za-z0-9_-]{1,100}$/.test(suppliedId)
    ? suppliedId
    : crypto.randomUUID();
  const status =
    Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500;
  const candidateCode = error?.cause?.code ?? error?.code;
  const causeCode =
    typeof candidateCode === "string" && /^[A-Z0-9_]{1,40}$/.test(candidateCode)
      ? candidateCode
      : undefined;

  console.error({ requestId, status, causeCode });
  response.setHeader("X-Request-Id", requestId);
  response.status(status).json({
    error: {
      code: status === 500 ? "INTERNAL_ERROR" : "INVALID_REQUEST",
      message: status === 500 ? "Internal server error" : "Invalid request",
      request_id: requestId,
    },
  });
};

app.use(errorHandler);
