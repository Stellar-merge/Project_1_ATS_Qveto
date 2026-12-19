import fs from "node:fs";
import path from "node:path";

/** Resolves a repository-level `database/<subdir>` directory from source or dist. */
export function resolveDatabaseDir(subdir: "migrations" | "seed"): string {
  const candidates = [
    path.resolve(__dirname, `../../../database/${subdir}`),
    path.resolve(process.cwd(), `../database/${subdir}`),
    path.resolve(process.cwd(), `database/${subdir}`),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      return candidate;
    }
  }

  throw new Error(
    `Could not locate database/${subdir} directory. Checked: ${candidates.join(", ")}`
  );
}

/** Lists all `.sql` files in a directory sorted lexicographically. */
export function getSortedSqlFiles(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => path.join(dir, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

/** Validates that every SQL file is readable and non-empty. */
export function assertNonEmptySqlFiles(filePaths: string[]): void {
  for (const filePath of filePaths) {
    const content = fs.readFileSync(filePath, "utf8").trim();
    if (!content) {
      throw new Error(`SQL file is empty: ${filePath}`);
    }
  }
}
