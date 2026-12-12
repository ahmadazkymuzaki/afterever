import fs from "fs/promises";
import { NextResponse } from "next/server";
import { prisma, ensureSqlitePragmas } from "@/lib/prisma";
import { getStorageRoot } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbOk = false;
  let storageOk = false;

  try {
    await ensureSqlitePragmas();
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }

  try {
    const root = getStorageRoot();
    await fs.mkdir(root, { recursive: true });
    await fs.access(root);
    storageOk = true;
  } catch {
    storageOk = false;
  }

  const healthy = dbOk && storageOk;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      checks: {
        database: dbOk ? "ok" : "error",
        storage: storageOk ? "ok" : "error",
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
