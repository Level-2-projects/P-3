import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();

router.post(
  "/donors/lookup",
  requireRole("reception_nurse"),
  controller.lookupDonorController,
);
router.post(
  "/donors",
  requireRole("reception_nurse"),
  controller.createDonorController,
);
router.patch(
  "/donors/:id",
  requireRole("reception_nurse"),
  controller.updateDonorController,
);
router.post(
  "/visits",
  requireRole("reception_nurse"),
  controller.createVisitController,
);
router.post(
  "/visits/:id/consents",
  requireRole("reception_nurse"),
  controller.recordConsentController,
);
router.post(
  "/visits/:id/assessment",
  requireRole("reception_nurse"),
  controller.recordAssessmentController,
);
router.post(
  "/visits/:id/decision",
  requireRole("center_physician"),
  controller.decideVisitController,
);

router.get("/visits", requireRole("center_physician"), controller.listVisitsController);

router.post("/donations", requireRole("reception_nurse", "center_physician"), controller.recordDonationController);

export default router;
