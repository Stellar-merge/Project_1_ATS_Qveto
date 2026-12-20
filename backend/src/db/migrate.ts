import fs from "node:fs";
import path from "node:path";
import type { PoolClient } from "pg";
import { pool } from "../config/db.js";
import {
  assertNonEmptySqlFiles,
  getSortedSqlFiles,
  resolveDatabaseDir,
} from "./sqlFiles.js";

async function ensureMigrationsTable(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function getAppliedMigrations(client: PoolClient): Promise<Set<string>> {
  const result = await client.query<{ filename: string }>(
    "SELECT filename FROM schema_migrations ORDER BY filename ASC"
  );
  return new Set(result.rows.map((row) => row.filename));
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const migrationsDir = resolveDatabaseDir("migrations");
  const sqlFiles = getSortedSqlFiles(migrationsDir);

  if (sqlFiles.length === 0) {
    throw new Error(`No .sql migration files found in ${migrationsDir}`);
  }

  console.log(
    `Found ${sqlFiles.length} migration file(s) in ${migrationsDir}: ${sqlFiles
      .map((f) => path.basename(f))
      .join(", ")}`
  );

  if (dryRun) {
    assertNonEmptySqlFiles(sqlFiles);
    console.log("Dry run passed: migration files located and non-empty.");
    return;
  }

  try {
    const client = await pool.connect();
    try {
      await ensureMigrationsTable(client);
      const applied = await getAppliedMigrations(client);

      let appliedCount = 0;
      let skippedCount = 0;

      for (const filePath of sqlFiles) {
        const filename = path.basename(filePath);
        if (applied.has(filename)) {
          console.log(`Skipping already applied migration: ${filename}`);
          skippedCount += 1;
          continue;
        }

        const sql = fs.readFileSync(filePath, "utf8");
        console.log(`Applying migration: ${filename}...`);
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING",
          [filename]
        );
        appliedCount += 1;
      }

      console.log(
        `Migrations complete. Applied: ${appliedCount}, Skipped: ${skippedCount}.`
      );
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(
    "Database migration failed:",
    err instanceof Error ? err.message : err
  );
  process.exitCode = 1;
});
