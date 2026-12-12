import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";

const router = Router();
const bankManager = requireRole("blood_bank_manager");

router.get("/units/:code", bankManager, controller.getUnitByNumberController);
router.get(
  "/donations/:id/units",
  bankManager,
  controller.listDonationUnitsController,
);
router.get("/inventory/expired", bankManager, controller.listExpiredUnitsController);
router.get("/inventory", bankManager, controller.listInventoryController);
router.post(
  "/units/:id/removal",
  bankManager,
  controller.removeUnitController,
);
router.post(
  "/units/:id/evaluation",
  requireRole("blood_bank_manager", "center_physician"),
  controller.evaluateUnitController,
);
router.post(
  "/temperature-logs",
  bankManager,
  controller.createTemperatureLogController,
);
router.get(
  "/temperature-logs",
  bankManager,
  controller.listTemperatureLogsController,
);

export default router;
