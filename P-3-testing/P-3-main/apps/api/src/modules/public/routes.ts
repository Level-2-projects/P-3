import { Router } from "express";
import * as controller from "./controller.js";

const router = Router();

router.get("/public/centers", controller.listPublicCentersController);

export default router;
