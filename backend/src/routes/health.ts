import { Router } from "express";
import { checkDatabaseConnection } from "../config/db.js";

const router = Router();

router.get("/health", async (_req, res) => {
  const db = await checkDatabaseConnection();

  res.status(db.connected ? 200 : 503).json({
    status: db.connected ? "ok" : "degraded",
    service: "ats-qveto-backend",
    database: db.connected ? "connected" : "disconnected",
    ...(db.error ? { databaseError: db.error } : {}),
    timestamp: new Date().toISOString(),
  });
});

export default router;
