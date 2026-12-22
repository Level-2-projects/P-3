import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();

router.post(
  "/requests",
  requireRole("treating_doctor"),
  controller.createRequestController,
);
router.get(
  "/requests",
  requireRole("treating_doctor"),
  controller.listRequestsController,
);
//--------------
router.get(
  "/requests/:id",
  requireRole("treating_doctor"),
  controller.getRequestByIdController,
);
router.post(
  "/requests/:id/cancel",
  requireRole("treating_doctor"),
  controller.cancelRequestController,
);
//--------------
router.get(
  "/inbox/requests",
  requireRole("blood_bank_manager"),
  controller.listInboxRequestsController,
);
router.post(
  "/requests/:id/offers",
  requireRole("blood_bank_manager"),
  controller.createOfferController,
);


router.post("/patients/lookup",requireRole("treating_doctor"), controller.lookupPatientController);

export default router;
