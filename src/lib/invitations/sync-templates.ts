import type { PrismaClient } from "@prisma/client";
import { GLOBAL_DEMO_TEMPLATE_CODE } from "./template-demo-types";
import { ELEGAN_GREY_TEMPLATE, INVITATION_TEMPLATES } from "./templates-registry";

let cachedSyncAt = 0;
let inFlightSync: Promise<void> | null = null;
const SYNC_TTL_MS = 5 * 60 * 1000;

/**
 * Syncs active `INVITATION_TEMPLATES` into `invitation_templates`, safely re-points
 * any existing `Invitation` rows using removed templates over to the default active
 * template (`elegan-grey`), and purges obsolete `invitation_templates` and
 * `template_demo_configs` rows without breaking foreign-key integrity.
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
    const activeCodes = INVITATION_TEMPLATES.map((t) => t.code);

    if (!force) {
      const existing = await db.invitationTemplate.findMany({
        select: { code: true },
      });
      const existingSet = new Set(existing.map((e) => e.code));
      const exactMatch =
        existing.length === activeCodes.length &&
        activeCodes.every((code) => existingSet.has(code));
      if (exactMatch) {
        cachedSyncAt = Date.now();
        return;
      }
    }

    const activeIds: string[] = [];
    let defaultTemplateDbId: string | null = null;

    for (const tpl of INVITATION_TEMPLATES) {
      const row = await db.invitationTemplate.upsert({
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
        select: { id: true, code: true },
      });
      activeIds.push(row.id);
      if (row.code === ELEGAN_GREY_TEMPLATE.code) {
        defaultTemplateDbId = row.id;
      }
    }

    const fallbackId = defaultTemplateDbId ?? activeIds[0] ?? null;

    // Safely migrate any workspace invitations referencing removed templates before deleting rows
    if (fallbackId && activeIds.length > 0) {
      await db.invitation.updateMany({
        where: {
          templateId: { notIn: activeIds },
        },
        data: {
          templateId: fallbackId,
        },
      });

      await db.invitationTemplate.deleteMany({
        where: {
          code: { notIn: activeCodes },
        },
      });

      await db.templateDemoConfig.deleteMany({
        where: {
          templateCode: {
            notIn: [GLOBAL_DEMO_TEMPLATE_CODE, ...activeCodes],
          },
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
