import type { TemplateDefinition } from "./types";

/**
 * Pure client- & server-safe types and resolution logic for Super Admin-managed
 * template demo photos. Ensures zero runtime dependency on `/public/demo/*` files.
 */

export const GLOBAL_DEMO_TEMPLATE_CODE = "__GLOBAL__";

export const DEMO_MEDIA_URL_PATTERN = /^\/api\/demo-media\/[A-Za-z0-9_-]+$/;

export interface DemoGalleryItem {
  id: string;
  url: string;
  caption: string | null;
}

export interface TemplateDemoSlotConfig {
  coverImageUrl: string | null;
  thumbnailUrl: string | null;
  partner1PhotoUrl: string | null;
  partner2PhotoUrl: string | null;
  story1PhotoUrl: string | null;
  story2PhotoUrl: string | null;
  qrisImageUrl: string | null;
  gallery: DemoGalleryItem[];
  updatedAt?: string | null;
}

export interface TemplateDemoMap {
  global: TemplateDemoSlotConfig;
  byTemplate: Record<string, TemplateDemoSlotConfig>;
}

export const EMPTY_DEMO_SLOT_CONFIG: TemplateDemoSlotConfig = {
  coverImageUrl: null,
  thumbnailUrl: null,
  partner1PhotoUrl: null,
  partner2PhotoUrl: null,
  story1PhotoUrl: null,
  story2PhotoUrl: null,
  qrisImageUrl: null,
  gallery: [],
  updatedAt: null,
};

export const EMPTY_TEMPLATE_DEMO_MAP: TemplateDemoMap = {
  global: { ...EMPTY_DEMO_SLOT_CONFIG, gallery: [] },
  byTemplate: {},
};

export interface ResolvedTemplateDemoMedia {
  coverImageUrl: string;
  thumbnailUrl: string;
  partner1PhotoUrl: string;
  partner2PhotoUrl: string;
  story1PhotoUrl: string;
  story2PhotoUrl: string;
  qrisImageUrl: string;
  gallery: DemoGalleryItem[];
  hasCustomOverride: boolean;
  hasGlobalDefault: boolean;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Clean, self-contained inline SVG placeholder used whenever a demo photo slot
 * has not yet been uploaded in Super Admin (avoiding any `/public/demo/*` assets).
 */
export function buildDemoPlaceholderSvg(params: {
  title: string;
  subtitle?: string;
  bgHex?: string;
  accentHex?: string;
  textHex?: string;
  aspect?: "landscape" | "portrait" | "square";
}): string {
  const bg = params.bgHex || "#F3EFEA";
  const accent = params.accentHex || "#928573";
  const text = params.textHex || "#303333";
  const w = params.aspect === "portrait" ? 720 : params.aspect === "square" ? 720 : 1200;
  const h = params.aspect === "portrait" ? 960 : params.aspect === "square" ? 720 : 800;
  const cx = Math.round(w / 2);
  const cy = Math.round(h / 2);
  const safeTitle = escapeXml(params.title.slice(0, 44));
  const safeSub = escapeXml((params.subtitle || "Atur foto demo di Super Admin").slice(0, 64));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
    <defs>
      <radialGradient id="g" cx="50%" cy="38%" r="70%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="${bg}"/>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <rect x="28" y="28" width="${w - 56}" height="${h - 56}" rx="12" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy - 44}" r="42" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.8"/>
    <path d="M${cx - 18} ${cy - 34} L${cx - 4} ${cy - 50} L${cx + 8} ${cy - 38} L${cx + 16} ${cy - 46} L${cx + 22} ${cy - 34} Z" fill="${accent}" fill-opacity="0.65"/>
    <circle cx="${cx - 10}" cy="${cy - 54}" r="4.5" fill="${accent}" fill-opacity="0.65"/>
    <text x="${cx}" y="${cy + 26}" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="600" fill="${text}" fill-opacity="0.88">${safeTitle}</text>
    <text x="${cx}" y="${cy + 58}" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" letter-spacing="1.5" fill="${text}" fill-opacity="0.58">${safeSub}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function isConfiguredSlot(slot?: TemplateDemoSlotConfig | null): boolean {
  if (!slot) return false;
  return Boolean(
    slot.coverImageUrl ||
      slot.thumbnailUrl ||
      slot.partner1PhotoUrl ||
      slot.partner2PhotoUrl ||
      slot.story1PhotoUrl ||
      slot.story2PhotoUrl ||
      slot.qrisImageUrl ||
      slot.gallery.length > 0
  );
}

/**
 * Resolves all demo media URLs for a given template with precedence:
 * 1. Template-specific override (`demoMap.byTemplate[template.code]`)
 * 2. Global Super Admin default (`demoMap.global`)
 * 3. Clean generated SVG data-URI placeholder (no `/public/demo/*` files)
 */
export function resolveTemplateDemoMedia(
  template: Pick<TemplateDefinition, "code" | "name" | "palette">,
  demoMap?: TemplateDemoMap | null
): ResolvedTemplateDemoMedia {
  const globalCfg = demoMap?.global ?? EMPTY_DEMO_SLOT_CONFIG;
  const tplCfg = demoMap?.byTemplate?.[template.code] ?? EMPTY_DEMO_SLOT_CONFIG;

  const bg = template.palette.background;
  const accent = template.palette.primary;
  const text = template.palette.text;

  const coverImageUrl =
    tplCfg.coverImageUrl ||
    globalCfg.coverImageUrl ||
    buildDemoPlaceholderSvg({
      title: template.name,
      subtitle: "COVER DEMO • SUPER ADMIN",
      bgHex: bg,
      accentHex: accent,
      textHex: text,
      aspect: "landscape",
    });

  const thumbnailUrl =
    tplCfg.thumbnailUrl ||
    tplCfg.coverImageUrl ||
    globalCfg.thumbnailUrl ||
    globalCfg.coverImageUrl ||
    coverImageUrl;

  const partner1PhotoUrl =
    tplCfg.partner1PhotoUrl ||
    globalCfg.partner1PhotoUrl ||
    buildDemoPlaceholderSvg({
      title: "The Groom",
      subtitle: "FOTO MEMPELAI PRIA",
      bgHex: bg,
      accentHex: accent,
      textHex: text,
      aspect: "portrait",
    });

  const partner2PhotoUrl =
    tplCfg.partner2PhotoUrl ||
    globalCfg.partner2PhotoUrl ||
    buildDemoPlaceholderSvg({
      title: "The Bride",
      subtitle: "FOTO MEMPELAI WANITA",
      bgHex: bg,
      accentHex: accent,
      textHex: text,
      aspect: "portrait",
    });

  const story1PhotoUrl =
    tplCfg.story1PhotoUrl ||
    globalCfg.story1PhotoUrl ||
    tplCfg.coverImageUrl ||
    globalCfg.coverImageUrl ||
    buildDemoPlaceholderSvg({
      title: "Our First Chapter",
      subtitle: "FOTO CERITA CINTA 1",
      bgHex: bg,
      accentHex: accent,
      textHex: text,
      aspect: "landscape",
    });

  const story2PhotoUrl =
    tplCfg.story2PhotoUrl ||
    globalCfg.story2PhotoUrl ||
    tplCfg.gallery[0]?.url ||
    globalCfg.gallery[0]?.url ||
    buildDemoPlaceholderSvg({
      title: "Towards Forever",
      subtitle: "FOTO CERITA CINTA 2",
      bgHex: bg,
      accentHex: accent,
      textHex: text,
      aspect: "landscape",
    });

  const qrisImageUrl =
    tplCfg.qrisImageUrl ||
    globalCfg.qrisImageUrl ||
    buildDemoPlaceholderSvg({
      title: "QRIS Demo",
      subtitle: "AMPLOP DIGITAL",
      bgHex: "#FFFFFF",
      accentHex: accent,
      textHex: "#231F1D",
      aspect: "square",
    });

  const rawGallery =
    tplCfg.gallery.length > 0
      ? tplCfg.gallery
      : globalCfg.gallery.length > 0
        ? globalCfg.gallery
        : [];

  const gallery: DemoGalleryItem[] =
    rawGallery.length > 0
      ? rawGallery
      : [
          {
            id: "demo-ph-1",
            url: coverImageUrl,
            caption: `${template.name} — Momen Kebersamaan`,
          },
          {
            id: "demo-ph-2",
            url: partner1PhotoUrl,
            caption: "Potret Mempelai Pria",
          },
          {
            id: "demo-ph-3",
            url: partner2PhotoUrl,
            caption: "Potret Mempelai Wanita",
          },
          {
            id: "demo-ph-4",
            url: story1PhotoUrl,
            caption: "Awal Kisah Perjalanan",
          },
          {
            id: "demo-ph-5",
            url: story2PhotoUrl,
            caption: "Menuju Hari Bahagia",
          },
          {
            id: "demo-ph-6",
            url: buildDemoPlaceholderSvg({
              title: "Wedding Gallery",
              subtitle: "GALERI PREWEDDING",
              bgHex: bg,
              accentHex: accent,
              textHex: text,
              aspect: "landscape",
            }),
            caption: "Galeri Hari Bahagia",
          },
        ];

  return {
    coverImageUrl,
    thumbnailUrl,
    partner1PhotoUrl,
    partner2PhotoUrl,
    story1PhotoUrl,
    story2PhotoUrl,
    qrisImageUrl,
    gallery,
    hasCustomOverride: isConfiguredSlot(tplCfg),
    hasGlobalDefault: isConfiguredSlot(globalCfg),
  };
}
