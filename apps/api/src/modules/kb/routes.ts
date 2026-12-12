import { Router } from "express";
import { requireAuth } from "../../core/auth/require-auth.js";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();

router.get(
  "/kb/published",
  controller.listPublishedKbController,
);
router.get(
  "/kb",
  requireAuth,
  requireRole("system_admin"),
  controller.listKbController,
);
router.post(
  "/kb",
  requireAuth,
  requireRole("system_admin"),
  controller.createKbArticleController,
);
router.post(
  "/kb/:id/submit",
  requireAuth,
  requireRole("system_admin"),
  controller.submitKbArticleController,
);
router.post(
  "/kb/:id/review",
  requireAuth,
  requireRole("system_admin"),
  controller.reviewKbArticleController,
);

export default router;
