import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();
const centerManager = requireRole("blood_bank_manager");

router.post("/offers/:id/issue", centerManager, controller.issueOfferController);
router.post(
  "/offers/:id/dispatch",
  centerManager,
  controller.dispatchOfferController,
);
router.post(
  "/offers/:id/handover",
  centerManager,
  controller.handoverOfferController,
);
router.post(
  "/transfer-items/:id/receive",
  requireRole("treating_doctor"),
  controller.receiveTransferItemController,
);
router.post(
  "/transfer-items/:id/return",
  requireRole("treating_doctor", "blood_bank_manager"),
  controller.returnTransferItemController,
);
router.post(
  "/donations/:id/recall",
  requireRole("blood_bank_manager", "center_physician"),
  controller.recallDonationController,
);
router.get(
  "/documents/:docType/:entityId",
  requireRole("blood_bank_manager", "treating_doctor"),
  controller.renderDocumentController,
);

export default router;
