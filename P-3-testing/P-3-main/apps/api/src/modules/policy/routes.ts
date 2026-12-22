import { Router } from "express";
import { requireAuth } from "../../core/auth/require-auth.js";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();

router.get(
  "/policy/active",
  requireAuth,
  controller.getActivePolicyController,
);
router.get(
  "/policy/drafts",
  requireAuth,
  requireRole("system_admin"),
  controller.listPolicyDraftsController,
);
router.post(
  "/policy/drafts",
  requireAuth,
  requireRole("system_admin"),
  controller.createPolicyDraftController,
);
router.post(
  "/policy/drafts/:id/approve",
  requireAuth,
  requireRole("system_admin"),
  controller.approvePolicyDraftController,
);
router.post(
  "/policy/drafts/:id/signoff",
  requireAuth,
  requireRole("system_admin"),
  controller.signoffPolicyDraftController,
);

export default router;
