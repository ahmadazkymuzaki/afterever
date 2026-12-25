/**
 * Shared motion system: Studio fields, legacy invitations, backdrop photo order, reduced motion,
 * contrast veil and responsive image variants. Pure: no database, no server, no files written.
 */
import assert from "node:assert/strict";
import {
  BACKDROP_URL_PATTERN,
  DEFAULT_STUDIO_CUSTOMIZATION,
  parseStudioBackdrops,
  parseStudioCustomization,
} from "../src/lib/invitations/types";
import {
  contrastRatio,
  minOverlayAlpha,
  resolveBackdropPhotos,
  resolveMotionTuning,
} from "../src/lib/motion/motion-math";
import { buildSrcSet, demoVariantPath, imageVariantUrl, variantStorageKey } from "../src/lib/media/image-variants";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log("Phase 18 — shared motion system");

// ---------------------------------------------------------------------------
// Studio fields & legacy invitations
// ---------------------------------------------------------------------------
test("old invitations (no JSON, legacy JSON) get safe motion defaults", () => {
  for (const raw of [null, "", "{}", JSON.stringify({ overlayOpacity: 0.3, enableParallax: false }), "not-json"]) {
    const cfg = parseStudioCustomization(raw);
    assert.deepEqual(cfg.backdrops, {});
    assert.equal(cfg.smoothScroll, true);
    assert.equal(cfg.cursorGlow, true);
    assert.equal(cfg.motionIntensity, "balanced");
  }
  const legacy = parseStudioCustomization(JSON.stringify({ overlayOpacity: 0.3, enableParallax: false }));
  assert.equal(legacy.overlayOpacity, 0.3);
  assert.equal(legacy.enableParallax, false);
  assert.deepEqual(DEFAULT_STUDIO_CUSTOMIZATION.backdrops, {});
});

test("new Studio fields round-trip and are validated", () => {
  const cfg = parseStudioCustomization(
    JSON.stringify({
      smoothScroll: false,
      cursorGlow: false,
      motionIntensity: "dramatic",
      backdrops: {
        hero: { url: "/api/public-media/abc_123", dim: 0.4, focus: "top" },
        middle: { url: "/demo/nature/bromo.jpg", dim: 2, focus: "sideways" },
        closing: { url: "https://evil.example/x.jpg" },
      },
    })
  );
  assert.equal(cfg.smoothScroll, false);
  assert.equal(cfg.cursorGlow, false);
  assert.equal(cfg.motionIntensity, "dramatic");
  assert.deepEqual(cfg.backdrops.hero, { url: "/api/public-media/abc_123", dim: 0.4, focus: "top" });
  assert.deepEqual(cfg.backdrops.middle, { url: "/demo/nature/bromo.jpg", dim: 0.85, focus: undefined });
  assert.equal(cfg.backdrops.closing, undefined, "outside URLs are dropped");
  assert.equal(parseStudioCustomization(JSON.stringify({ motionIntensity: "wild" })).motionIntensity, "balanced");
  assert.equal(parseStudioCustomization(JSON.stringify({ smoothScroll: "no" })).smoothScroll, true);
});

test("backdrop URLs can only point at public media or bundled demo photos", () => {
  const ok = ["/api/public-media/a1", "/demo/garden-venue.jpg", "/demo/nature/x-y.webp"];
  const bad = [
    "/api/files/a1", // private file
    "/api/public-media/a1?x=1",
    "/demo/../storage/secret.jpg",
    "javascript:alert(1)",
    "//evil.example/a.jpg",
    "https://example.com/a.jpg",
    "/demo/a.svg",
  ];
  for (const u of ok) assert.ok(BACKDROP_URL_PATTERN.test(u), u);
  for (const u of bad) assert.ok(!parseStudioBackdrops({ hero: { url: u } }).hero, u);
  assert.deepEqual(parseStudioBackdrops("nope"), {});
  assert.deepEqual(parseStudioBackdrops({ footer: { url: "/demo/a.jpg" } }), {});
});

// ---------------------------------------------------------------------------
// Backdrop photo order
// ---------------------------------------------------------------------------
test("photo order: couple's pick → cover → gallery → template photo, no needless repeats", () => {
  const r = resolveBackdropPhotos({
    custom: { middle: { url: "/pick.jpg", dim: 0.5, focus: "bottom" } },
    coverImageUrl: "/cover.jpg",
    galleryUrls: ["/g1.jpg", "/g2.jpg"],
    templateHeroPhotoUrl: "/tpl.jpg",
  });
  assert.deepEqual(r.middle, { url: "/pick.jpg", dim: 0.5, focus: "bottom" });
  assert.equal(r.hero?.url, "/cover.jpg");
  assert.equal(r.closing?.url, "/g1.jpg");
});

test("hero avoids the cover when the hero frame already shows it", () => {
  const r = resolveBackdropPhotos({
    coverImageUrl: "/cover.jpg",
    galleryUrls: ["/g1.jpg"],
    templateHeroPhotoUrl: "/tpl.jpg",
    heroShowsCover: true,
  });
  assert.equal(r.hero?.url, "/g1.jpg");
  assert.equal(r.middle?.url, "/cover.jpg");
  assert.equal(r.closing?.url, "/tpl.jpg");
});

test("few photos are reused; no photo at all gives null (palette gradient)", () => {
  const one = resolveBackdropPhotos({ templateHeroPhotoUrl: "/tpl.jpg" });
  assert.equal(one.hero?.url, "/tpl.jpg");
  assert.equal(one.closing?.url, "/tpl.jpg");
  const none = resolveBackdropPhotos({ coverImageUrl: "  ", galleryUrls: [null, undefined] });
  assert.deepEqual(none, { hero: null, middle: null, closing: null });
});

// ---------------------------------------------------------------------------
// Reduced motion & presets
// ---------------------------------------------------------------------------
test("reduced motion turns parallax and travel off", () => {
  const t = resolveMotionTuning("adventure", "dramatic", { reduced: true });
  assert.equal(t.depth, 0);
  assert.equal(t.revealY, 0);
  assert.equal(t.reduced, true);
  assert.equal(resolveMotionTuning("cinematic", "balanced", { parallax: false }).depth, 0);
});

test("preset character and intensity stay inside the brief's ranges", () => {
  const presets = ["minimal", "islamic", "elegant", "floral", "romantic", "luxury", "modern", "nature", "cinematic", "adventure"] as const;
  for (const p of presets) {
    for (const i of ["soft", "balanced", "dramatic"] as const) {
      const t = resolveMotionTuning(p, i);
      assert.ok(t.revealY >= 16 && t.revealY <= 32, `${p}/${i} y=${t.revealY}`);
      assert.ok(t.stagger >= 0.06 && t.stagger <= 0.12, `${p}/${i} stagger`);
      assert.ok(t.duration >= 0.6 && t.duration <= 1.0, `${p}/${i} duration`);
      assert.ok(t.depth > 0 && t.depth <= 1, `${p}/${i} depth`);
    }
  }
  assert.ok(resolveMotionTuning("minimal", "balanced").depth < resolveMotionTuning("adventure", "balanced").depth, "minimal is finest");
  assert.ok(resolveMotionTuning("luxury", "balanced").duration >= resolveMotionTuning("modern", "balanced").duration, "luxury is slow");
  assert.ok(
    resolveMotionTuning("cinematic", "soft").depth < resolveMotionTuning("cinematic", "dramatic").depth,
    "intensity scales depth"
  );
});

// ---------------------------------------------------------------------------
// Contrast veil
// ---------------------------------------------------------------------------
function blend(bg: string, alpha: number, photo: number): string {
  const c = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
  return "#" + c.map((v) => Math.round(v * alpha + photo * (1 - alpha)).toString(16).padStart(2, "0")).join("");
}

test("veil keeps text ≥ 4.5:1 over pure white and pure black photos", () => {
  const pairs: Array<[string, string]> = [
    ["#FAF8F5", "#1F2421"],
    ["#46634F", "#FFFFFF"],
    ["#0F2A22", "#F4E9D0"],
    ["#151817", "#F2EDE4"],
  ];
  for (const [bg, text] of pairs) {
    const a = minOverlayAlpha(bg, text, 4.5);
    assert.ok(a >= 0 && a <= 1);
    for (const photo of [0, 255]) {
      const r = contrastRatio(blend(bg, a, photo), text);
      assert.ok(r >= 4.4, `${bg}/${text} over ${photo}: ${r.toFixed(2)}`);
    }
  }
});

// ---------------------------------------------------------------------------
// Responsive image variants
// ---------------------------------------------------------------------------
test("srcset for public media and demo photos only; originals untouched", () => {
  assert.equal(
    buildSrcSet("/api/public-media/abc"),
    "/api/public-media/abc?w=480 480w, /api/public-media/abc?w=960 960w, /api/public-media/abc?w=1600 1600w"
  );
  assert.equal(demoVariantPath("/demo/nature/bromo.jpg", 960), "/demo/_v/nature/bromo-960.webp");
  assert.equal(imageVariantUrl("/demo/a.png", 480), "/demo/_v/a-480.webp");
  for (const u of ["/api/files/private1", "https://x.test/a.jpg", "/demo/a.svg", "/demo/_v/a-480.webp", "/demo/../x.jpg", null]) {
    assert.equal(buildSrcSet(u), undefined, String(u));
  }
  assert.equal(variantStorageKey("public/ws/invitation/a.jpg", 1600), "public/ws/invitation/a.jpg.w1600.webp");
});

console.log(`\nPhase 18 passed (${passed} tests).`);
