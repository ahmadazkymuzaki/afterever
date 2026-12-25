/**
 * Pure helpers for the shared motion system (no React, no DOM) so they can be unit-tested:
 * per-preset motion character, intensity scaling, backdrop photo resolution and
 * the overlay strength needed to keep text readable over any photo.
 */
import type { MotionPresetId } from "@/lib/invitations/types";

export type MotionIntensity = "soft" | "balanced" | "dramatic";

export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];


interface PresetCharacter {
  /** Parallax depth 0..1 (1 = deepest). */
  depth: number;
  /** Reveal travel in px. */
  y: number;
  /** Gap between items revealing together, seconds. */
  stagger: number;
  /** Reveal duration, seconds. */
  duration: number;
}

/**
 * minimal = finest, islamic = calm & symmetric, floral/romantic = gentle flow,
 * luxury = slow & stately, adventure/cinematic = deepest parallax.
 */
export const PRESET_CHARACTER: Record<MotionPresetId, PresetCharacter> = {
  minimal: { depth: 0.4, y: 16, stagger: 0.07, duration: 0.7 },
  islamic: { depth: 0.5, y: 18, stagger: 0.09, duration: 0.9 },
  elegant: { depth: 0.6, y: 22, stagger: 0.08, duration: 0.8 },
  floral: { depth: 0.65, y: 22, stagger: 0.1, duration: 0.9 },
  romantic: { depth: 0.65, y: 22, stagger: 0.1, duration: 0.9 },
  luxury: { depth: 0.7, y: 24, stagger: 0.11, duration: 1.0 },
  modern: { depth: 0.7, y: 20, stagger: 0.06, duration: 0.65 },
  nature: { depth: 0.85, y: 26, stagger: 0.08, duration: 0.85 },
  cinematic: { depth: 1, y: 28, stagger: 0.09, duration: 0.95 },
  adventure: { depth: 1, y: 32, stagger: 0.08, duration: 0.9 },
};

const INTENSITY_SCALE: Record<MotionIntensity, { depth: number; y: number }> = {
  soft: { depth: 0.6, y: 0.75 },
  balanced: { depth: 0.85, y: 1 },
  dramatic: { depth: 1, y: 1.15 },
};

export interface MotionTuning {
  /** Parallax depth 0..1; 0 disables parallax. */
  depth: number;
  revealY: number;
  stagger: number;
  duration: number;
  ease: [number, number, number, number];
  reduced: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function resolveMotionTuning(
  presetId: MotionPresetId | undefined,
  intensity: MotionIntensity | undefined,
  options: { reduced?: boolean; parallax?: boolean } = {}
): MotionTuning {
  const base = PRESET_CHARACTER[presetId ?? "elegant"] ?? PRESET_CHARACTER.elegant;
  const scale = INTENSITY_SCALE[intensity ?? "balanced"] ?? INTENSITY_SCALE.balanced;
  const reduced = Boolean(options.reduced);
  const parallax = options.parallax !== false;
  return {
    depth: reduced || !parallax ? 0 : clamp(base.depth * scale.depth, 0, 1),
    revealY: reduced ? 0 : Math.round(clamp(base.y * scale.y, 16, 32)),
    stagger: clamp(base.stagger, 0.06, 0.12),
    duration: clamp(base.duration, 0.6, 1.0),
    ease: MOTION_EASE,
    reduced,
  };
}

// ---------------------------------------------------------------------------
// Backdrop photos
// ---------------------------------------------------------------------------

export type BackdropSlot = "hero" | "middle" | "closing";
export type BackdropFocus = "top" | "center" | "bottom";

export interface BackdropChoice {
  url: string;
  dim?: number;
  focus?: BackdropFocus;
}

export interface BackdropSources {
  /** Photos the couple picked per slot in Studio (highest priority). */
  custom?: Partial<Record<BackdropSlot, BackdropChoice | null | undefined>>;
  coverImageUrl?: string | null;
  galleryUrls?: (string | null | undefined)[];
  templateHeroPhotoUrl?: string | null;
  /** The hero frame already shows the cover: give the hero backdrop another photo when one exists. */
  heroShowsCover?: boolean;
}

/**
 * Order: couple's pick → invitation cover → gallery photos → template hero photo.
 * Slots without a pick take the next photo not already used, so sections don't all repeat
 * the same image while others exist. Null = no photo at all (caller draws a palette gradient).
 */
export function resolveBackdropPhotos(
  sources: BackdropSources
): Record<BackdropSlot, BackdropChoice | null> {
  const pool: string[] = [];
  for (const url of [sources.coverImageUrl, ...(sources.galleryUrls ?? []), sources.templateHeroPhotoUrl]) {
    const u = typeof url === "string" ? url.trim() : "";
    if (u && !pool.includes(u)) pool.push(u);
  }
  const slots: BackdropSlot[] = ["hero", "middle", "closing"];
  const used = new Set<string>();
  const result = { hero: null, middle: null, closing: null } as Record<BackdropSlot, BackdropChoice | null>;

  // Couple's picks first, so automatic slots avoid them.
  for (const slot of slots) {
    const pick = sources.custom?.[slot];
    if (pick?.url) {
      result[slot] = pick;
      used.add(pick.url);
    }
  }
  const cover = sources.coverImageUrl?.trim();
  for (const slot of slots) {
    if (result[slot]) continue;
    const avoid = slot === "hero" && sources.heroShowsCover && cover ? cover : null;
    const fresh = pool.find((u) => !used.has(u) && u !== avoid);
    const url = fresh ?? pool[0];
    if (!url) continue;
    used.add(url);
    result[slot] = { url };
  }
  return result;
}

// ---------------------------------------------------------------------------
// Contrast
// ---------------------------------------------------------------------------

function parseHex(hex: string): [number, number, number] | null {
  const h = hex.trim().replace(/^#/, "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: string, b: string): number {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return 21;
  const la = luminance(pa);
  const lb = luminance(pb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Smallest opacity of a `bg`-coloured veil over a photo that keeps `text` at `ratio`
 * contrast whatever the photo is (tested against pure black and pure white, blended
 * in sRGB like the browser does). Returns 0..1.
 */
export function minOverlayAlpha(bg: string, text: string, ratio = 4.5): number {
  const pb = parseHex(bg);
  const pt = parseHex(text);
  if (!pb || !pt) return 0.6;
  const lt = luminance(pt);
  const ok = (alpha: number) =>
    [0, 255].every((photo) => {
      const mixed = pb.map((c) => Math.round(alpha * c + (1 - alpha) * photo)) as [number, number, number];
      const lm = luminance(mixed);
      return (Math.max(lm, lt) + 0.05) / (Math.min(lm, lt) + 0.05) >= ratio;
    });
  for (let a = 0; a <= 1.0001; a += 0.01) {
    if (ok(a)) return Math.round(a * 100) / 100;
  }
  return 1;
}
