import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();

router.get("/offers", requireRole("blood_bank_manager"), controller.listOffersController);
router.post(
  "/offers/:id/approve",
  requireRole("treating_doctor"),
  controller.approveOfferController,
);
router.post(
  "/offers/:id/paper-verification",
  requireRole("blood_bank_manager"),
  controller.verifyPaperController,
);
router.post(
  "/offers/:id/patient-sample",
  requireRole("blood_bank_manager"),
  controller.receivePatientSampleController,
);
router.get(
  "/offers/:id/patient-identity",
  requireRole("blood_bank_manager", "lab_tech"),
  controller.patientIdentityController,
);
router.post(
  "/samples/:id/typing",
  requireRole("lab_tech"),
  controller.recordTypingController,
);
router.post(
  "/typing/:id/review",
  requireRole("lab_tech"),
  controller.reviewTypingController,
);
router.post(
  "/reservations/:id/crossmatch",
  requireRole("lab_tech"),
  controller.recordCrossmatchController,
);
router.post(
  "/crossmatch/:id/review",
  requireRole("lab_tech"),
  controller.reviewCrossmatchController,
);
router.get(
  "/lab/crossmatches",
  requireRole("lab_tech"),
  controller.listCrossmatchesController,
);
router.get(
  "/requests/:id/form",
  requireRole("treating_doctor"),
  controller.requestFormController,
);

export default router;
