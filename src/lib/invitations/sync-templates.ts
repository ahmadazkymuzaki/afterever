import type { PrismaClient } from "@prisma/client";
import { INVITATION_TEMPLATES } from "./templates-registry";

let cachedSyncAt = 0;
let inFlightSync: Promise<void> | null = null;
const SYNC_TTL_MS = 5 * 60 * 1000;

/**
 * Ensures all 100 templates from INVITATION_TEMPLATES (50 core + 50 expansion)
 * exist in the database without deleting or mutating legacy codes (`classic-ivory`, `sage-botanical`, `modern-editorial`).
 * Safe to invoke concurrently in server components and API handlers.
 */
export async function ensureAll50TemplatesInDb(
  client?: PrismaClient,
  force = false
): Promise<void> {
  if (!force && cachedSyncAt > 0 && Date.now() - cachedSyncAt < SYNC_TTL_MS && !client) {
    return;
  }
  if (!force && !client && inFlightSync) {
    return inFlightSync;
  }

  const run = async () => {
    const db = client ?? (await import("@/lib/prisma")).prisma;

    // Fast path: if all 50 codes already exist and are synced, avoid redundant writes unless forced
    if (!force) {
      const existing = await db.invitationTemplate.findMany({
        select: { code: true },
      });
      const existingSet = new Set(existing.map((e) => e.code));
      const allPresent = INVITATION_TEMPLATES.every((t) => existingSet.has(t.code));
      if (allPresent) {
        cachedSyncAt = Date.now();
        return;
      }
    }

    for (const tpl of INVITATION_TEMPLATES) {
      await db.invitationTemplate.upsert({
        where: { code: tpl.code },
        update: {
          name: tpl.name,
          description: tpl.description,
          previewColor: tpl.palette.background,
          accentColor: tpl.palette.primary,
          fontHeading: tpl.typography.headingFont,
          fontBody: tpl.typography.bodyFont,
          isPremium: tpl.isPremium,
        },
        create: {
          code: tpl.code,
          name: tpl.name,
          description: tpl.description,
          previewColor: tpl.palette.background,
          accentColor: tpl.palette.primary,
          fontHeading: tpl.typography.headingFont,
          fontBody: tpl.typography.bodyFont,
          isPremium: tpl.isPremium,
        },
      });
    }

    cachedSyncAt = Date.now();
  };

  if (client || force) {
    await run();
    return;
  }

  inFlightSync = run().finally(() => {
    inFlightSync = null;
  });
  return inFlightSync;
}

export function resetTemplateSyncCacheForTests() {
  cachedSyncAt = 0;
  inFlightSync = null;
}

export const ensureAllTemplatesInDb = ensureAll50TemplatesInDb;
