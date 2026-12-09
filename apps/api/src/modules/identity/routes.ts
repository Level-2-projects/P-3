import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";
import { requireAuth } from "../../core/auth/require-auth.js";

const router = Router();


router.post("/auth/login", controller.loginController);
router.post("/auth/logout", controller.logoutController);
router.get("/me",requireAuth,controller.meController);

router.post("/institutions", requireAuth, requireRole("system_admin"), controller.createInstitutionController);
router.get("/institutions", requireAuth, requireRole("system_admin"), controller.getInstitutionsController);

router.post("/users", requireAuth, requireRole("system_admin","facility_admin"), controller.createUserController);
router.get("/audit", requireAuth, requireRole("system_admin"),controller.getAuditEventsController);
router.post("/dcenters", requireAuth, requireRole("system_admin"), controller.createCenterController);
router.get("public/center",requireAuth,requireRole("sytem_admin"),controller.getCentersController);
router.get("/users", requireAuth, requireRole("system_admin"), controller.getUsersController);
    
export default router;