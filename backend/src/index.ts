import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import healthRouter from "./routes/health.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true,
  })
);
app.use(express.json());

app.use("/api", healthRouter);

app.listen(env.port, () => {
  console.log(`ATS backend listening on http://localhost:${env.port}`);
});
