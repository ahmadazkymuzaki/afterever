import type { TemplateDemoConfig } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { IMAGE_VARIANT_WIDTHS, variantStorageKey } from "@/lib/media/image-variants";
import { storageProvider } from "@/lib/storage";
import {
  DEMO_MEDIA_URL_PATTERN,
  EMPTY_DEMO_SLOT_CONFIG,
  GLOBAL_DEMO_TEMPLATE_CODE,
  type DemoGalleryItem,
  type TemplateDemoMap,
  type TemplateDemoSlotConfig,
} from "./template-demo-types";

const CACHE_TTL_MS = 5_000;
let cachedDemoMap: { expiresAt: number; value: TemplateDemoMap } | null = null;

export function clearTemplateDemoCache(): void {
  cachedDemoMap = null;
}

export function extractDemoAssetIdFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const match = trimmed.match(/^\/api\/demo-media\/([A-Za-z0-9_-]+)$/);
  return match?.[1] ?? null;
}

export function sanitizeDemoMediaUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!DEMO_MEDIA_URL_PATTERN.test(trimmed)) {
    throw new Error(`URL media demo tidak valid: "${trimmed}". Gunakan fitur upload Super Admin.`);
  }
  return trimmed;
}

export function parseDemoGalleryJson(raw?: string | null): DemoGalleryItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: DemoGalleryItem[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const entry = parsed[i];
      if (!entry || typeof entry !== "object") continue;
      const url = typeof entry.url === "string" ? entry.url.trim() : "";
      if (!DEMO_MEDIA_URL_PATTERN.test(url)) continue;
      const id =
        typeof entry.id === "string" && entry.id.trim()
          ? entry.id.trim().slice(0, 64)
          : `gal-${i + 1}`;
      const caption =
        typeof entry.caption === "string" && entry.caption.trim()
          ? entry.caption.trim().slice(0, 160)
          : null;
      items.push({ id, url, caption });
    }
    return items.slice(0, 24);
  } catch {
    return [];
  }
}

function rowToSlotConfig(row?: TemplateDemoConfig | null): TemplateDemoSlotConfig {
  if (!row) {
    return { ...EMPTY_DEMO_SLOT_CONFIG, gallery: [] };
  }
  return {
    coverImageUrl: row.coverImageUrl || null,
    thumbnailUrl: row.thumbnailUrl || null,
    partner1PhotoUrl: row.partner1PhotoUrl || null,
    partner2PhotoUrl: row.partner2PhotoUrl || null,
    story1PhotoUrl: row.story1PhotoUrl || null,
    story2PhotoUrl: row.story2PhotoUrl || null,
    qrisImageUrl: row.qrisImageUrl || null,
    gallery: parseDemoGalleryJson(row.galleryJson),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Loads the entire Super Admin template demo configuration map (`global` + `byTemplate`).
 * Fast in-memory 5-second cache, invalidated immediately when Super Admin saves changes.
 */
export async function getTemplateDemoMap(forceRefresh = false): Promise<TemplateDemoMap> {
  const now = Date.now();
  if (!forceRefresh && cachedDemoMap && cachedDemoMap.expiresAt > now) {
    return cachedDemoMap.value;
  }

  const rows = await prisma.templateDemoConfig.findMany();
  let globalCfg: TemplateDemoSlotConfig = { ...EMPTY_DEMO_SLOT_CONFIG, gallery: [] };
  const byTemplate: Record<string, TemplateDemoSlotConfig> = {};

  for (const row of rows) {
    const slot = rowToSlotConfig(row);
    if (row.templateCode === GLOBAL_DEMO_TEMPLATE_CODE) {
      globalCfg = slot;
    } else {
      byTemplate[row.templateCode] = slot;
    }
  }

  const value: TemplateDemoMap = { global: globalCfg, byTemplate };
  cachedDemoMap = { expiresAt: now + CACHE_TTL_MS, value };
  return value;
}

function collectReferencedAssetIds(rows: TemplateDemoConfig[]): Set<string> {
  const ids = new Set<string>();
  const addUrl = (u?: string | null) => {
    const id = extractDemoAssetIdFromUrl(u);
    if (id) ids.add(id);
  };
  for (const r of rows) {
    addUrl(r.coverImageUrl);
    addUrl(r.thumbnailUrl);
    addUrl(r.partner1PhotoUrl);
    addUrl(r.partner2PhotoUrl);
    addUrl(r.story1PhotoUrl);
    addUrl(r.story2PhotoUrl);
    addUrl(r.qrisImageUrl);
    for (const g of parseDemoGalleryJson(r.galleryJson)) {
      addUrl(g.url);
    }
  }
  return ids;
}

/**
 * Deletes specific PlatformDemoAsset records (and their cached WebP files on disk)
 * ONLY if they are no longer referenced by any TemplateDemoConfig row.
 */
export async function cleanupUnreferencedDemoAssets(candidateIds: string[]): Promise<number> {
  const uniqueCandidates = Array.from(new Set(candidateIds.filter(Boolean)));
  if (uniqueCandidates.length === 0) return 0;

  const allConfigs = await prisma.templateDemoConfig.findMany();
  const stillReferenced = collectReferencedAssetIds(allConfigs);

  let removed = 0;
  for (const assetId of uniqueCandidates) {
    if (stillReferenced.has(assetId)) continue;
    const asset = await prisma.platformDemoAsset.findUnique({ where: { id: assetId } });
    if (!asset) continue;

    await prisma.platformDemoAsset.delete({ where: { id: asset.id } }).catch(() => {});
    await storageProvider.delete(asset.storageKey);
    await Promise.all(
      IMAGE_VARIANT_WIDTHS.map((w) =>
        storageProvider.delete(variantStorageKey(asset.storageKey, w))
      )
    );
    removed += 1;
  }
  return removed;
}

export async function upsertTemplateDemoConfig(params: {
  templateCode: string;
  input: {
    coverImageUrl?: string | null;
    thumbnailUrl?: string | null;
    partner1PhotoUrl?: string | null;
    partner2PhotoUrl?: string | null;
    story1PhotoUrl?: string | null;
    story2PhotoUrl?: string | null;
    qrisImageUrl?: string | null;
    gallery?: Array<{ id?: string; url: string; caption?: string | null }>;
  };
  updatedById?: string | null;
}): Promise<TemplateDemoSlotConfig> {
  const existing = await prisma.templateDemoConfig.findUnique({
    where: { templateCode: params.templateCode },
  });

  const previousAssetIds: string[] = [];
  if (existing) {
    for (const id of collectReferencedAssetIds([existing])) {
      previousAssetIds.push(id);
    }
  }

  const sanitizedGallery: DemoGalleryItem[] = Array.isArray(params.input.gallery)
    ? params.input.gallery
        .slice(0, 24)
        .map((g, idx) => {
          const validUrl = sanitizeDemoMediaUrl(g.url);
          if (!validUrl) return null;
          return {
            id: typeof g.id === "string" && g.id.trim() ? g.id.trim().slice(0, 64) : `gal-${idx + 1}`,
            url: validUrl,
            caption:
              typeof g.caption === "string" && g.caption.trim()
                ? g.caption.trim().slice(0, 160)
                : null,
          };
        })
        .filter((x): x is DemoGalleryItem => x !== null)
    : existing
      ? parseDemoGalleryJson(existing.galleryJson)
      : [];

  const dataPayload = {
    coverImageUrl:
      params.input.coverImageUrl !== undefined
        ? sanitizeDemoMediaUrl(params.input.coverImageUrl)
        : existing?.coverImageUrl ?? null,
    thumbnailUrl:
      params.input.thumbnailUrl !== undefined
        ? sanitizeDemoMediaUrl(params.input.thumbnailUrl)
        : existing?.thumbnailUrl ?? null,
    partner1PhotoUrl:
      params.input.partner1PhotoUrl !== undefined
        ? sanitizeDemoMediaUrl(params.input.partner1PhotoUrl)
        : existing?.partner1PhotoUrl ?? null,
    partner2PhotoUrl:
      params.input.partner2PhotoUrl !== undefined
        ? sanitizeDemoMediaUrl(params.input.partner2PhotoUrl)
        : existing?.partner2PhotoUrl ?? null,
    story1PhotoUrl:
      params.input.story1PhotoUrl !== undefined
        ? sanitizeDemoMediaUrl(params.input.story1PhotoUrl)
        : existing?.story1PhotoUrl ?? null,
    story2PhotoUrl:
      params.input.story2PhotoUrl !== undefined
        ? sanitizeDemoMediaUrl(params.input.story2PhotoUrl)
        : existing?.story2PhotoUrl ?? null,
    qrisImageUrl:
      params.input.qrisImageUrl !== undefined
        ? sanitizeDemoMediaUrl(params.input.qrisImageUrl)
        : existing?.qrisImageUrl ?? null,
    galleryJson: JSON.stringify(sanitizedGallery),
    updatedById: params.updatedById ?? null,
  };

  const saved = await prisma.templateDemoConfig.upsert({
    where: { templateCode: params.templateCode },
    create: {
      templateCode: params.templateCode,
      ...dataPayload,
    },
    update: dataPayload,
  });

  clearTemplateDemoCache();
  await cleanupUnreferencedDemoAssets(previousAssetIds);

  return rowToSlotConfig(saved);
}

export async function resetTemplateDemoConfig(templateCode: string): Promise<boolean> {
  const existing = await prisma.templateDemoConfig.findUnique({
    where: { templateCode },
  });
  if (!existing) return false;

  const previousIds = Array.from(collectReferencedAssetIds([existing]));
  await prisma.templateDemoConfig.delete({ where: { id: existing.id } });
  clearTemplateDemoCache();
  await cleanupUnreferencedDemoAssets(previousIds);
  return true;
}
