import path from "node:path";
import dotenv from "dotenv";

// Load root .env first, then backend/.env if present
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:3000",
  mongodbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/ats_qveto",
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === "production"
      ? ""
      : "dev_only_insecure_secret_change_in_env"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1d",
  cookieName: "ats_token",
  uploadDir:
    process.env.UPLOAD_DIR ?? (process.env.VERCEL ? "/tmp/uploads" : "../uploads"),
  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB ?? 5),
  geminiApiKey: (process.env.GEMINI_API_KEY ?? "").trim(),
  geminiModel: (process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite").trim() || "gemini-3.5-flash-lite",
  llmTimeoutMs: Math.max(3000, Number(process.env.LLM_TIMEOUT_MS ?? 20000) || 20000),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "",
  supabasePublishableKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    "",
};
