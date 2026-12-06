import express from "express";
import identityRoutes from "./modules/identity/routes.js";
import { requireAuth } from "./core/auth/require-auth.js";
export const app = express();

// Middleware to parse JSON request bodies
app.use(express.json()); 

app.use("/auth", identityRoutes);