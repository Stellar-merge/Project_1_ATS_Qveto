import { Pool } from "pg";
import { env } from "./env.js";

/** Shared PostgreSQL connection pool. */
export const pool = new Pool(
  env.databaseUrl
    ? { connectionString: env.databaseUrl }
    : {
        host: env.pgHost,
        port: env.pgPort,
        user: env.pgUser,
        password: env.pgPassword,
        database: env.pgDatabase,
      }
);

/** Executes a lightweight query to verify database reachability. */
export async function checkDatabaseConnection(): Promise<{
  connected: boolean;
  error?: string;
}> {
  try {
    await pool.query("SELECT 1");
    return { connected: true };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : "Unknown database error",
    };
  }
}
