import { Router } from "express";
import { requireAuth } from "../../core/auth/require-auth.js";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();

router.get(
  "/audit",
  requireAuth,
  requireRole("system_admin"),
  controller.listAuditEventsController,
);

export default router;
