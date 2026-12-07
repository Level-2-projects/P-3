import cors from "cors";
import express from "express";
import identityRoutes from "./modules/identity/routes.js";

export const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "Idempotency-Key",
      "X-Request-Id",
    ],
  }),
);

app.use(express.json());
app.use("/api/v1", identityRoutes);