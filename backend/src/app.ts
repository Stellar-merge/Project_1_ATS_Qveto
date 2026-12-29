import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { ensureBootstrapData } from "./db/bootstrap.js";
import applicationsRouter from "./routes/applications.js";
import analyticsRouter from "./routes/analytics.js";
import authRouter from "./routes/auth.js";
import candidateRouter from "./routes/candidate.js";
import healthRouter from "./routes/health.js";
import hrRouter from "./routes/hr.js";
import interviewsRouter from "./routes/interviews.js";
import jobsRouter from "./routes/jobs.js";
import offersRouter from "./routes/offers.js";
import onboardingRouter from "./routes/onboarding.js";
import resumesRouter from "./routes/resumes.js";

export const app = express();

const allowedOrigins = new Set(
  [
    env.frontendUrl,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  ].filter(Boolean)
);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin) || origin.endsWith(".vercel.app")) {
        callback(null, true);
        return;
      }
      callback(null, env.frontendUrl);
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());
app.use(async (_req, _res, next) => {
  try {
    await ensureBootstrapData();
  } catch (err) {
    console.warn(
      "MongoDB bootstrap skipped on request (check MONGODB_URI):",
      err instanceof Error ? err.message : err
    );
  }
  next();
});

app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    service: "ats-qveto-backend",
    health: "/api/health",
  });
});

app.use("/api", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/candidate", candidateRouter);
app.use("/api/resumes", resumesRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/hr", hrRouter);
app.use("/api/interviews", interviewsRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/offers", offersRouter);
app.use("/api/onboarding", onboardingRouter);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
