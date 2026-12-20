import fs from "node:fs";
import path from "node:path";
import type { PoolClient } from "pg";
import { pool } from "../config/db.js";
import {
  assertNonEmptySqlFiles,
  getSortedSqlFiles,
  resolveDatabaseDir,
} from "./sqlFiles.js";

const REQUIRED_TABLES = [
  "roles",
  "companies",
  "users",
  "candidate_profiles",
  "resume_metadata",
  "jobs",
  "applications",
] as const;

async function verifySchemaReady(client: PoolClient): Promise<void> {
  const result = await client.query<{ table_name: string; exists: boolean }>(
    `SELECT t AS table_name, to_regclass('public.' || t) IS NOT NULL AS exists
     FROM unnest($1::text[]) AS t`,
    [REQUIRED_TABLES]
  );

  const missing = result.rows
    .filter((row) => !row.exists)
    .map((row) => row.table_name);

  if (missing.length > 0) {
    throw new Error(
      `Missing required database tables (${missing.join(", ")}). ` +
        "Apply your schema / Task 1.2 migrations before running the seed script."
    );
  }
}

async function printTableSummary(client: PoolClient): Promise<void> {
  const counts: Record<string, number> = {};
  for (const table of REQUIRED_TABLES) {
    const res = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM ${table}`
    );
    counts[table] = Number(res.rows[0]?.count ?? 0);
  }

  console.log("Seed completed. Current row counts:");
  for (const [table, count] of Object.entries(counts)) {
    console.log(`  - ${table}: ${count}`);
  }
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const seedDir = resolveDatabaseDir("seed");
  const sqlFiles = getSortedSqlFiles(seedDir);

  if (sqlFiles.length === 0) {
    throw new Error(`No .sql seed files found in ${seedDir}`);
  }

  console.log(
    `Found ${sqlFiles.length} seed file(s) in ${seedDir}: ${sqlFiles
      .map((f) => path.basename(f))
      .join(", ")}`
  );

  if (dryRun) {
    assertNonEmptySqlFiles(sqlFiles);
    console.log("Dry run passed: seed files located and non-empty.");
    return;
  }

  try {
    const client = await pool.connect();
    try {
      await verifySchemaReady(client);

      for (const filePath of sqlFiles) {
        const sql = fs.readFileSync(filePath, "utf8");
        console.log(`Executing ${path.basename(filePath)}...`);
        await client.query(sql);
      }

      await printTableSummary(client);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(
    "Database seeding failed:",
    err instanceof Error ? err.message : err
  );
  process.exitCode = 1;
});
