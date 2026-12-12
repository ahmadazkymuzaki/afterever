import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqliteInitialized: boolean | undefined;
  sqliteInitPromise: Promise<void> | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Ensures SQLite busy_timeout, foreign key constraints, and WAL mode are enabled.
 * Deduplicates concurrent initialization calls within the same process.
 */
export async function ensureSqlitePragmas(): Promise<void> {
  if (globalForPrisma.sqliteInitialized) return;
  if (globalForPrisma.sqliteInitPromise) {
    return globalForPrisma.sqliteInitPromise;
  }

  globalForPrisma.sqliteInitPromise = (async () => {
    try {
      await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
      await prisma.$queryRawUnsafe("PRAGMA foreign_keys = ON;");
      await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
      await prisma.$queryRawUnsafe("PRAGMA synchronous = NORMAL;");
      globalForPrisma.sqliteInitialized = true;
    } catch (err) {
      console.error("[Prisma] Failed to set SQLite PRAGMAs:", err);
    } finally {
      globalForPrisma.sqliteInitPromise = undefined;
    }
  })();

  return globalForPrisma.sqliteInitPromise;
}
