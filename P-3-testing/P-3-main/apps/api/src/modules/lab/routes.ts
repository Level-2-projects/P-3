import { Router } from "express";
import { requireRole } from "../../core/auth/require-role.js";
import * as controller from "./controller.js";
import { listReleaseQueue } from "./repo.js";
import {listPatientSamples} from "./repo.js";
const router = Router();

router.post(
  "/units/:id/results",
  requireRole("lab_tech"),
  controller.recordLabResultController,
);
router.post(
  "/results/:id/review",
  requireRole("lab_tech"),
  controller.reviewLabResultController,
);
router.post(
  "/units/:id/approve-and-release",
  requireRole("center_physician"),
  controller.approveAndReleaseUnitController,
);
router.post(
  "/units/:id/decisions",
  requireRole("center_physician"),
  controller.decideUnitController,
);
router.get("/lab/units", requireRole("lab_tech"), controller.listLabUnitsController);
router.get(
  "/lab/typing",
  requireRole("lab_tech"),
  controller.listTypingUnitsController,
);
router.get("/release-queue", requireRole("center_physician"), async (request, response) => {
  const stage = request.query.stage === "decision" ? "decision" : "release";
  const centerId = request.user!.centerId;
  response.json({ items: centerId ? await listReleaseQueue(centerId, stage) : [] });
});


router.get("/lab/typing", requireRole("lab_tech"), async (request, response) => {
  const centerId = request.user!.centerId;
  response.json({ items: centerId ? await listPatientSamples(centerId) : [] });
});

export default router;
