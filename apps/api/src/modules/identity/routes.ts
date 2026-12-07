import { Router } from "express";

import {
  loginController,
  logoutController,
  meController,
} from "./controller.js";
import { requireAuth } from "../../core/auth/require-auth.js";

const router = Router();

router.post("/auth/login", loginController);
router.post("/auth/logout", logoutController);
router.get("/me", requireAuth, meController);

export default router;