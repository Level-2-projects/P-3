import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";
import { requireAuth } from "../../core/auth/require-auth.js";

const router = Router();


router.post("/auth/login", controller.loginController);
router.post("/auth/logout", controller.logoutController);
router.get("/me",requireAuth,controller.meController);

router.post("/institutions", requireAuth, requireRole("system_admin"), controller.createInstitutionController);

router.post("/users", requireAuth, requireRole("system_admin","facility_admin"), controller.createUserController);
router.get("/audit-events", requireAuth, requireRole("system_admin"),controller.getAuditEventsController);
router.post("/centers", requireAuth, requireRole("system_admin"), controller.createCenterController);
router.post(
  "/centers/:id/licenses",
  requireAuth,
  requireRole("system_admin"),
  controller.createCenterLicenseController,
);
router.patch(
  "/users/:id/status",
  requireAuth,
  requireRole("system_admin", "facility_admin"),
  controller.updateUserStatusController,
);
router.get(
  "/institutions",
  requireAuth,
  requireRole("system_admin"),
  controller.listInstitutionsController,
);
router.get(
  "/centers",
  requireAuth,
  requireRole("system_admin", "facility_admin"),
  controller.listCentersController,
);
router.get(
  "/centers/:id/licenses",
  requireAuth,
  requireRole("system_admin", "facility_admin"),
  controller.listCenterLicensesController,
);
router.get(
  "/users",
  requireAuth,
  requireRole("system_admin", "facility_admin"),
  controller.listUsersController,
);

export default router;