import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

/**
 * WAL-aware SQLite migration runner with `PRAGMA busy_timeout = 30000`.
 * Used by `deploy/update.sh` when `prisma migrate deploy` encounters SQLite `database is locked`
 * while the live web server or WhatsApp worker is actively connected.
 */
async function main() {
  const prisma = new PrismaClient();
  try {
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 30000;");
    await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id"                    TEXT PRIMARY KEY NOT NULL,
        "checksum"              TEXT NOT NULL,
        "finished_at"           DATETIME,
        "migration_name"        TEXT NOT NULL,
        "logs"                  TEXT,
        "rolled_back_at"        DATETIME,
        "started_at"            DATETIME NOT NULL DEFAULT current_timestamp,
        "applied_steps_count"   INTEGER UNSIGNED NOT NULL DEFAULT 0
      );
    `);

    const appliedRows = (await prisma.$queryRawUnsafe(
      `SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
    )) as Array<{ migration_name: string }>;
    const applied = new Set(appliedRows.map((r) => r.migration_name));

    const migrationsDir = path.resolve(process.cwd(), "prisma", "migrations");
    if (!fs.existsSync(migrationsDir)) {
      console.log("No prisma/migrations directory found.");
      return;
    }

    const dirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    let appliedCount = 0;
    for (const dirName of dirs) {
      if (applied.has(dirName)) continue;
      const sqlFile = path.join(migrationsDir, dirName, "migration.sql");
      if (!fs.existsSync(sqlFile)) continue;

      const sql = fs.readFileSync(sqlFile, "utf8");
      const checksum = crypto.createHash("sha256").update(sql).digest("hex");

      console.log(`Applying migration: ${dirName} ...`);
      const statements = sql
        .split(";")
        .map((s) =>
          s
            .split("\n")
            .filter((line) => !line.trim().startsWith("--"))
            .join("\n")
            .trim()
        )
        .filter(Boolean);

      for (const stmt of statements) {
        await prisma.$executeRawUnsafe(stmt);
      }

      await prisma.$executeRawUnsafe(
        `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
         VALUES (?, ?, datetime('now'), ?, NULL, NULL, datetime('now'), 1)`,
        crypto.randomUUID(),
        checksum,
        dirName
      );
      appliedCount += 1;
      console.log(`Applied: ${dirName}`);
    }

    if (appliedCount === 0) {
      console.log("All migrations are already applied.");
    } else {
      console.log(`Successfully applied ${appliedCount} migration(s).`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Migration runner error:", err);
  process.exit(1);
});
