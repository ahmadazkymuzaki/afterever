import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "../src/lib/auth";
import { getDemoInvitationData } from "../src/lib/invitations/demo-fixture";
import { EVERAFTER_ORIGINAL_TRACKS } from "../src/lib/invitations/music-library";
import { ensureAll50TemplatesInDb } from "../src/lib/invitations/sync-templates";
import { ADVENTURE_20_TEMPLATES, NATURE_EDITORIAL_PRESETS } from "../src/lib/invitations/templates-adventure-20";
import { INVITATION_TEMPLATES, TEMPLATE_CATEGORIES } from "../src/lib/invitations/templates-registry";
import {
  getContrastRatio,
  getEditorialShadowCss,
  parseStudioCustomization,
} from "../src/lib/invitations/types";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";

const PORT = 3109;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const EXPECTED_NATURE_SLUGS = [
  "bromo-sunrise-promise",
  "rinjani-eternal-love",
  "merbabu-above-the-clouds",
  "prau-golden-morning",
  "ranu-kumbolo-story",
  "sindoro-sumbing-romance",
  "lawu-forest-promise",
  "ijen-blue-romance",
  "kerinci-skybound",
  "kelimutu-three-colors",
  "papandayan-edelweiss",
  "gede-pangrango-forest",
  "puncak-andong",
  "kawah-putih-serenity",
  "dieng-highland-love",
  "raja-ampat-paradise",
  "nusa-penida-cliff-romance",
  "tumpak-sewu-forever",
  "labuan-bajo-sunset",
  "tropical-rainforest-love",
];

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
  console.log("Running Phase 15: Adventure & Nature 20 Luxury Editorial Templates tests...");

  // 1. Validate 20 exact destinations, distinct layouts, openings, interactive modes, photos & WCAG AA
  assert.equal(ADVENTURE_20_TEMPLATES.length, 20);
  assert.deepEqual(
    ADVENTURE_20_TEMPLATES.map((t) => t.code),
    EXPECTED_NATURE_SLUGS
  );

  const adventureCat = TEMPLATE_CATEGORIES.find((c) => c.id === "adventure-nature");
  assert.ok(adventureCat, "Kategori adventure-nature harus terdaftar");
  assert.equal(INVITATION_TEMPLATES.length, 123);

  const heroVariants = new Set<string>();
  const openings = new Set<string>();
  const interactives = new Set<string>();

  const attributionsRaw = await fs.readFile(
    path.resolve(process.cwd(), "public/demo/nature/ATTRIBUTIONS.json"),
    "utf8"
  );
  const attributions = JSON.parse(attributionsRaw) as Array<{ slug: string; license: string; width: number; bytes: number }>;
  const attrBySlug = new Map(attributions.map((a) => [a.slug, a]));

  for (const tpl of ADVENTURE_20_TEMPLATES) {
    assert.equal(tpl.categoryId, "adventure-nature");
    assert.equal(tpl.heroPhotoUrl, `/demo/nature/${tpl.code}.jpg`);
    assert.ok(tpl.destinationMeta?.photoCredit, `Missing photoCredit on ${tpl.code}`);

    // Verify physical JPEG file exists, >= 25 KB, valid FF D8 FF JPEG magic bytes
    const filePath = path.resolve(process.cwd(), "public", tpl.heroPhotoUrl!.slice(1));
    const buf = await fs.readFile(filePath);
    assert.ok(buf.length >= 25 * 1024, `${tpl.code}.jpg too small (${buf.length} bytes)`);
    assert.ok(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff, `${tpl.code}.jpg invalid JPEG magic bytes`);

    const attr = attrBySlug.get(tpl.code);
    assert.ok(attr, `Missing ATTRIBUTIONS.json record for ${tpl.code}`);

    const ratio = getContrastRatio(tpl.palette.text, tpl.palette.background);
    assert.ok(ratio >= 4.5, `Contrast fail on ${tpl.code}: ${ratio}:1`);

    heroVariants.add(tpl.heroVariant);
    openings.add(tpl.openingType);
    interactives.add(tpl.interactiveMode);

    const demo = getDemoInvitationData(tpl);
    assert.equal(demo.data.coverImageUrl, tpl.heroPhotoUrl);
    assert.ok(demo.data.media.some((m) => m.url === tpl.heroPhotoUrl));
  }

  assert.ok(heroVariants.size >= 6, "Harus memakai minimal 6 variasi hero editorial berbeda.");
  assert.equal(openings.size, 6, "Semua 6 opening Adventure & Nature harus dipakai.");
  assert.equal(interactives.size, 6, "Semua 6 interactive mode Adventure & Nature harus dipakai.");
  assert.equal(NATURE_EDITORIAL_PRESETS.length, 5);

  // Ambient Nature tracks present
  const ambientNatureTracks = EVERAFTER_ORIGINAL_TRACKS.filter((t) =>
    t.filterTags.includes("Ambient Nature")
  );
  assert.ok(ambientNatureTracks.length >= 2, "Harus tersedia minimal 2 trek Ambient Nature.");

  // Verify globals.css soft shadow & reduced-motion classes and shadow helper
  const cssText = await fs.readFile(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");
  for (const cls of [".ea-shadow-ambient", ".ea-shadow-float", ".ea-shadow-photo", ".ea-animate-mist", "prefers-reduced-motion"]) {
    assert.ok(cssText.includes(cls), `globals.css harus memuat ${cls}`);
  }
  assert.ok(getEditorialShadowCss("soft", "float").includes("rgba(25, 30, 25"));
  const parsedStudio = parseStudioCustomization(JSON.stringify({ shadowIntensity: "soft", openingStyle: "sunrise-reveal" }));
  assert.equal(parsedStudio.shadowIntensity, "soft");
  assert.equal(parsedStudio.openingStyle, "sunrise-reveal");

  await ensureAll50TemplatesInDb(prisma, true);

  // 2. Live HTTP server checks for all 20 /demo/<nature-slug> pages + non-destructive switch + shadowIntensity save
  const nextBin = path.resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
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

    const galleryRes = await fetch(`${BASE_URL}/templates`);
    assert.equal(galleryRes.status, 200);
    const galleryHtml = await galleryRes.text();
    assert.ok(
      galleryHtml.includes(`${INVITATION_TEMPLATES.length} Template`),
      `Gallery /templates harus memuat ${INVITATION_TEMPLATES.length} Template`
    );
    assert.ok(galleryHtml.includes("Adventure &amp; Nature") || galleryHtml.includes("Adventure & Nature"));

    for (let i = 0; i < ADVENTURE_20_TEMPLATES.length; i += 5) {
      const batch = ADVENTURE_20_TEMPLATES.slice(i, i + 5);
      await Promise.all(
        batch.map(async (tpl) => {
          const res = await fetch(`${BASE_URL}/demo/${tpl.code}`);
          assert.equal(res.status, 200, `/demo/${tpl.code} returned ${res.status}`);
          const html = await res.text();
          assert.ok(html.includes(tpl.heroPhotoUrl!), `/demo/${tpl.code} HTML harus mereferensikan ${tpl.heroPhotoUrl}`);
        })
      );
    }
    console.log("PASS: All 20 Adventure & Nature /demo/<slug> routes + photos verified live via HTTP 200");

    // Authenticated PATCH non-destructive switch to bromo-sunrise-promise + shadowIntensity=soft + openingStyle=sunrise-reveal
    const pw = "Phase15Secret123!";
    const pwHash = await hashPassword(pw);
    const user = await prisma.user.create({
      data: { email: `p15-${Date.now()}@everafter.test`, name: "Phase 15 Couple", passwordHash: pwHash, emailVerifiedAt: new Date() },
    });
    userId = user.id;
    const created = await createWorkspaceWithDefaults(user.id, {
      partner1Name: "Bagus",
      partner2Name: "Kirana",
      registrationType: "KUA",
      estimatedGuests: 150,
      totalBudget: 90_000_000,
      currentSavings: 20_000_000,
      monthlySavingsTarget: 5_000_000,
      selectedTemplateCode: "ivory-editorial",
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

    const bromoDb = await prisma.invitationTemplate.findUniqueOrThrow({ where: { code: "bromo-sunrise-promise" } });
    const patchRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: `everafter_session=${cookieMatch[1]}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        templateId: bromoDb.id,
        studioConfig: {
          shadowIntensity: "soft",
          openingStyle: "sunrise-reveal",
          sectionTransition: "editorial-reveal",
        },
      }),
    });
    assert.equal(patchRes.status, 200, "Switch ke bromo-sunrise-promise dengan shadowIntensity harus berhasil");

    const updatedInv = await prisma.invitation.findUniqueOrThrow({
      where: { workspaceId: wsId },
      include: { template: true, sections: true },
    });
    assert.equal(updatedInv.template.code, "bromo-sunrise-promise");
    assert.equal(updatedInv.partner1FullName, "Bagus");
    const studioSection = updatedInv.sections.find((s) => s.sectionKey === "STUDIO_CONFIG");
    const savedStudio = parseStudioCustomization(studioSection?.content);
    assert.equal(savedStudio.shadowIntensity, "soft");
    assert.equal(savedStudio.openingStyle, "sunrise-reveal");

    console.log("PASS: Non-destructive Adventure & Nature template switch & editorial shadowIntensity persisted!");
  } finally {
    child.kill();
    if (wsId) await prisma.weddingWorkspace.delete({ where: { id: wsId } }).catch(() => {});
    if (userId) await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  }
}

runTests()
  .catch((err) => {
    console.error("Phase 15 test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
