import cors from "cors";
import express from "express";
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
import { requireAuth } from "./core/auth/require-auth.js";
import { validatePatientDataProtectionConfig } from "./core/security/patient-data.js";

validatePatientDataProtectionConfig();

export const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "Idempotency-Key",
      "X-Request-Id",
    ],
  }),
);

app.use(express.json());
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