import path from "node:path";
import dotenv from "dotenv";

// Load root .env first, then backend/.env if present
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:3000",
  databaseUrl: process.env.DATABASE_URL ?? "",
  pgHost: process.env.PGHOST ?? "localhost",
  pgPort: Number(process.env.PGPORT ?? 5432),
  pgUser: process.env.PGUSER ?? "ats_user",
  pgPassword: process.env.PGPASSWORD ?? "ats_password",
  pgDatabase: process.env.PGDATABASE ?? "ats_qveto",
  jwtSecret: process.env.JWT_SECRET ?? "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1d",
  uploadDir: process.env.UPLOAD_DIR ?? "../uploads",
};
