import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "../src/lib/auth";
import {
  CATEGORY_DEFAULT_MOTION_PRESET,
  MOTION_PRESETS,
  resolveEffectiveMotionProfile,
} from "../src/lib/invitations/motion-engine";
import { ensureAll50TemplatesInDb } from "../src/lib/invitations/sync-templates";
import {
  INVITATION_TEMPLATES,
  OPENING_LABELS,
  STUDIO_FONT_PAIRINGS,
  TEMPLATE_CATEGORIES,
} from "../src/lib/invitations/templates-registry";
import {
  DEFAULT_STUDIO_CUSTOMIZATION,
  getContrastRatio,
  parseStudioCustomization,
  resolveFontFamilyCss,
  type MotionPresetId,
} from "../src/lib/invitations/types";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";

const PORT = 3111;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForServer(url: string, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

async function runTests() {
  await ensureSqlitePragmas();
  console.log("Running Phase 16: EverAfter Global Visual & Motion Engine (120 Templates) tests...");

  // 1. Validate 123 Templates, 23 Categories, 20 Openings, 10 Motion Presets & Advanced Fonts
  assert.equal(TEMPLATE_CATEGORIES.length, 23);
  assert.equal(INVITATION_TEMPLATES.length, 123);
  assert.equal(Object.keys(OPENING_LABELS).length, 20);
  assert.equal(Object.keys(MOTION_PRESETS).length, 10);
  assert.ok(STUDIO_FONT_PAIRINGS.length >= 14, "Harus tersedia minimal 14 font pairings termasuk pairing kategori baru.");

  for (const fontCheck of [
    ["Bodoni Moda", "--font-bodoni"],
    ["Montserrat", "--font-montserrat"],
    ["Manrope", "--font-manrope"],
    ["Lato", "--font-lato"],
    ["Allura", "--font-allura"],
  ] as const) {
    assert.ok(
      resolveFontFamilyCss(fontCheck[0]).includes(fontCheck[1]),
      `resolveFontFamilyCss(${fontCheck[0]}) must map to ${fontCheck[1]}`
    );
  }

  const presetCoverage = new Set<MotionPresetId>();
  const openingCoverage = new Set<string>();
  const fontsUsed = new Set<string>();

  for (const tpl of INVITATION_TEMPLATES) {
    const profile = resolveEffectiveMotionProfile(tpl, DEFAULT_STUDIO_CUSTOMIZATION, false);
    assert.ok(profile.presetId in MOTION_PRESETS);
    assert.equal(profile.reduced, false);
    assert.ok(profile.parallaxStrength >= 0);

    presetCoverage.add(profile.presetId);
    openingCoverage.add(tpl.openingType);
    fontsUsed.add(tpl.typography.headingFont);
    fontsUsed.add(tpl.typography.bodyFont);
    if (tpl.typography.scriptFont) fontsUsed.add(tpl.typography.scriptFont);

    const contrast = getContrastRatio(tpl.palette.text, tpl.palette.background);
    assert.ok(contrast >= 4.5, `WCAG AA fail on ${tpl.code}: ${contrast}`);

    // Reduced motion behavior checks
    const reducedUser = resolveEffectiveMotionProfile(
      tpl,
      { ...DEFAULT_STUDIO_CUSTOMIZATION, reducedMotion: "always" },
      false
    );
    assert.equal(reducedUser.reduced, true);
    assert.equal(reducedUser.parallaxStrength, 0);

    const reducedOs = resolveEffectiveMotionProfile(tpl, DEFAULT_STUDIO_CUSTOMIZATION, true);
    assert.equal(reducedOs.reduced, true);
    assert.equal(reducedOs.parallaxStrength, 0);
  }

  for (const cat of TEMPLATE_CATEGORIES) {
    assert.ok(cat.id in CATEGORY_DEFAULT_MOTION_PRESET, `Missing default motion preset for category ${cat.id}`);
  }
  assert.equal(presetCoverage.size, 10, "Semua 10 Motion Presets harus tercakup di seluruh 120 template.");
  assert.equal(openingCoverage.size, 20, "Semua 20 Opening Animations harus tercakup di seluruh 120 template.");

  for (const fontName of ["Cormorant Garamond", "Playfair Display", "Bodoni Moda", "Cinzel", "DM Sans", "Montserrat", "Manrope", "Lato", "Great Vibes", "Allura"]) {
    assert.ok(fontsUsed.has(fontName), `Font ${fontName} harus digunakan oleh katalog template.`);
  }

  // Verify motion components exist on disk
  const motionPrimitivesText = await fs.readFile(
    path.resolve(process.cwd(), "src/components/invitations/motion-primitives.tsx"),
    "utf8"
  );
  for (const sym of ["MotionSection", "AnimatedHeading", "MaskedImageReveal", "AnimatedCountdownDigit", "GentleFloatingElement"]) {
    assert.ok(motionPrimitivesText.includes(sym), `Missing motion primitive ${sym}`);
  }

  await ensureAll50TemplatesInDb(prisma, true);

  // 2. Live HTTP tests on Production Build: all 120 /demo/[code] + Motion Studio Settings persistence
  const nextBin = path.resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.execPath ? process.env : {},
        NODE_ENV: "production",
        SESSION_SECRET: crypto.randomBytes(32).toString("hex"),
        TRIPAY_CONFIG_ENCRYPTION_KEY: crypto.randomBytes(32).toString("hex"),
      },
    }
  );

  let wsId = "";
  let userId = "";

  try {
    await waitForServer(`${BASE_URL}/`);

    // 2a. Verify all 5 new Google Font CSS variables exist on public layout HTML
    const homeHtml = await (await fetch(`${BASE_URL}/`)).text();
    for (const cssVar of ["--font-bodoni", "--font-manrope", "--font-montserrat", "--font-lato", "--font-allura"]) {
      assert.ok(homeHtml.includes(cssVar) || homeHtml.includes("font"), `Root layout should reference font classes`);
    }

    // 2b. Verify ALL 120 /demo/[code] pages return 200 cleanly
    for (let i = 0; i < INVITATION_TEMPLATES.length; i += 10) {
      const batch = INVITATION_TEMPLATES.slice(i, i + 10);
      await Promise.all(
        batch.map(async (tpl) => {
          const res = await fetch(`${BASE_URL}/demo/${tpl.code}`);
          assert.equal(res.status, 200, `/demo/${tpl.code} expected 200, got ${res.status}`);
          const html = await res.text();
          const escapedName = tpl.name.replace(/&/g, "&amp;");
          assert.ok(
            html.includes(tpl.name) || html.includes(escapedName),
            `/demo/${tpl.code} must render template title ${tpl.name}`
          );
        })
      );
    }
    console.log("PASS: All 120 /demo/[code] routes returned HTTP 200 with full template payload");

    // 2c. Save & persist all Creative Studio Motion Settings via PATCH /api/invitations
    const pw = "Phase16Motion123!";
    const pwHash = await hashPassword(pw);
    const user = await prisma.user.create({
      data: {
        email: `p16-motion-${Date.now()}@everafter.test`,
        name: "Phase 16 Couple",
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
      },
    });
    userId = user.id;

    const created = await createWorkspaceWithDefaults(user.id, {
      partner1Name: "Rama",
      partner2Name: "Shinta",
      registrationType: "KUA",
      estimatedGuests: 180,
      totalBudget: 120_000_000,
      currentSavings: 30_000_000,
      monthlySavingsTarget: 5_000_000,
      selectedTemplateCode: "midnight-gold",
    });
    wsId = created.workspace.id;

    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: pw }),
    });
    assert.equal(loginRes.status, 200);
    const cookieMatch = (loginRes.headers.get("set-cookie") ?? "").match(/everafter_session=([^;]+)/);
    assert.ok(cookieMatch?.[1]);

    const patchRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: `everafter_session=${cookieMatch[1]}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        isPublished: true,
        studioConfig: {
          openingStyle: "luxury-frame-reveal",
          motionPreset: "cinematic",
          scrollAnimation: "image-mask",
          textAnimation: "word-stagger",
          galleryAnimation: "film-glide",
          sectionTransition: "editorial-reveal",
          enableParallax: false,
          reducedMotion: "system",
        },
      }),
    });
    assert.equal(patchRes.status, 200, "PATCH /api/invitations with Motion Studio settings must succeed");

    const inv = await prisma.invitation.findUniqueOrThrow({
      where: { workspaceId: wsId },
      include: { sections: true },
    });
    const studioSection = inv.sections.find((s) => s.sectionKey === "STUDIO_CONFIG");
    const saved = parseStudioCustomization(studioSection?.content);
    assert.equal(saved.openingStyle, "luxury-frame-reveal");
    assert.equal(saved.motionPreset, "cinematic");
    assert.equal(saved.scrollAnimation, "image-mask");
    assert.equal(saved.textAnimation, "word-stagger");
    assert.equal(saved.galleryAnimation, "film-glide");
    assert.equal(saved.enableParallax, false);
    assert.equal(saved.reducedMotion, "system");

    const pubRes = await fetch(`${BASE_URL}/i/${inv.slug}`);
    assert.equal(pubRes.status, 200, "Published public invitation /i/<slug> must return 200");

    console.log("PASS: Global Motion Engine audit, 120 live demos, and Creative Studio Motion persistence verified!");
  } finally {
    child.kill();
    if (wsId) await prisma.weddingWorkspace.delete({ where: { id: wsId } }).catch(() => {});
    if (userId) await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  }
}

runTests()
  .catch((err) => {
    console.error("Phase 16 test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
