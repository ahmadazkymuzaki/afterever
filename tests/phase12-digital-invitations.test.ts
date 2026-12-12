import "dotenv/config";
import assert from "node:assert/strict";
import { addDays } from "date-fns";
import { hashPassword } from "../src/lib/auth";
import {
  EntitlementError,
  requireInvitationTemplateAllowed,
} from "../src/lib/entitlements";
import { getDemoInvitationData } from "../src/lib/invitations/demo-fixture";
import { ensureAll50TemplatesInDb } from "../src/lib/invitations/sync-templates";
import {
  EVERAFTER_MUSIC_LIBRARY,
  INVITATION_TEMPLATES,
  OPENING_LABELS,
  TEMPLATE_CATEGORIES,
  isValidLibraryMusicUrl,
  resolveTemplateDefinition,
} from "../src/lib/invitations/templates-registry";
import {
  getContrastRatio,
  isSafeExternalHttpUrl,
  normalizeHex,
  parseStudioCustomization,
  type OpeningAnimationType,
} from "../src/lib/invitations/types";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";

async function runTests() {
  await ensureSqlitePragmas();
  console.log("Running Phase 12: Digital Wedding Invitation Platform tests...");

  // 1. Validate 123 Templates across 23 exact categories (incl. Signature Editorial)
  assert.equal(TEMPLATE_CATEGORIES.length, 23, "Harus tepat 23 kategori.");
  assert.equal(INVITATION_TEMPLATES.length, 123, "Harus tepat 123 template.");

  const seenCodes = new Set<string>();
  const seenNames = new Set<string>();
  const openingCoverage = new Set<OpeningAnimationType>();
  let freeCount = 0;
  let premiumCount = 0;

  for (const cat of TEMPLATE_CATEGORIES) {
    const inCat = INVITATION_TEMPLATES.filter((t) => t.categoryId === cat.id);
    const expectedCount =
      cat.id === "adventure-nature"
        ? 20
        : cat.id === "immersive-3d-world"
          ? 1
          : cat.id === "signature-editorial"
            ? 2
            : 5;
    assert.equal(
      inCat.length,
      expectedCount,
      `Kategori ${cat.label} harus memiliki tepat ${expectedCount} template (ditemukan ${inCat.length}).`
    );
  }

  for (const tpl of INVITATION_TEMPLATES) {
    assert.ok(!seenCodes.has(tpl.code), `Duplicate template code: ${tpl.code}`);
    assert.ok(!seenNames.has(tpl.name), `Duplicate template name: ${tpl.name}`);
    seenCodes.add(tpl.code);
    seenNames.add(tpl.name);

    assert.ok(normalizeHex(tpl.palette.background), `Invalid bg hex on ${tpl.code}`);
    assert.ok(normalizeHex(tpl.palette.primary), `Invalid primary hex on ${tpl.code}`);
    assert.ok(normalizeHex(tpl.palette.text), `Invalid text hex on ${tpl.code}`);

    const contrast = getContrastRatio(tpl.palette.text, tpl.palette.background);
    assert.ok(
      contrast >= 4.5,
      `Contrast ${tpl.code} (${contrast}:1) di bawah minimum WCAG AA 4.5:1`
    );

    assert.ok(tpl.openingType in OPENING_LABELS, `Unknown opening on ${tpl.code}`);
    openingCoverage.add(tpl.openingType);

    if (tpl.isPremium) premiumCount += 1;
    else freeCount += 1;
  }

  assert.equal(freeCount, 24, "Harus ada 24 template Gratis.");
  assert.equal(premiumCount, 99, "Harus ada 99 template Premium.");
  assert.equal(
    openingCoverage.size,
    20,
    "Semua 20 animasi opening harus digunakan oleh koleksi template."
  );

  // 2. Alias & Unknown Code Resolution
  assert.equal(
    resolveTemplateDefinition("interactive-village")?.code,
    "secret-garden"
  );
  assert.equal(resolveTemplateDefinition("classic-ivory")?.code, "champagne-pearl");
  assert.equal(resolveTemplateDefinition("sage-botanical")?.code, "sage-garden");
  assert.equal(resolveTemplateDefinition("modern-editorial")?.code, "ivory-editorial");
  assert.equal(resolveTemplateDefinition("unknown-fake-template"), null);

  // 3. Music Library & Browser URL Safety
  assert.equal(EVERAFTER_MUSIC_LIBRARY.length, 10);
  for (const track of EVERAFTER_MUSIC_LIBRARY) {
    assert.equal(isValidLibraryMusicUrl(track.url), true);
  }
  assert.equal(isValidLibraryMusicUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalHttpUrl("https://maps.google.com/?q=-6.2,106.8"), true);
  assert.equal(isSafeExternalHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalHttpUrl("data:text/html,hi"), false);

  // 4. Static Read-Only Demo Fixture Coverage (all 50 templates)
  for (const tpl of INVITATION_TEMPLATES) {
    const demo = getDemoInvitationData(tpl);
    assert.equal(demo.data.slug, `demo-${tpl.code}`);
    assert.ok(demo.data.partner1FullName.length > 0);
    assert.ok(demo.data.media.length >= 4);
    assert.ok(demo.data.wishes.length >= 3);
  }

  // 5. Studio Config Safe Parsing
  const parsedCustom = parseStudioCustomization(
    JSON.stringify({
      secondaryColor: "not-a-hex",
      textColor: "#FAF8F5",
      overlayOpacity: 2.5,
      openingStyle: "book-opening",
      liveStreamUrl: "https://youtube.com/live/demo",
      decorationStyle: "ornate",
    })
  );
  assert.equal(parsedCustom.secondaryColor, undefined);
  assert.equal(parsedCustom.textColor, "#FAF8F5");
  assert.equal(parsedCustom.overlayOpacity, 0.85);
  assert.equal(parsedCustom.openingStyle, "book-opening");
  assert.equal(parsedCustom.decorationStyle, "ornate");

  // 6. DB Sync, Free vs Premium Entitlements, Non-Destructive Switch & STUDIO_CONFIG
  await ensureAll50TemplatesInDb(prisma, true);
  const allDbTemplates = await prisma.invitationTemplate.findMany();
  const dbCodeSet = new Set(allDbTemplates.map((t) => t.code));
  for (const tpl of INVITATION_TEMPLATES) {
    assert.ok(dbCodeSet.has(tpl.code), `Template ${tpl.code} tidak ada di DB.`);
  }

  const testEmail = `phase12-${Date.now()}@everafter.test`;
  const passwordHash = await hashPassword("Phase12Secret123!");
  const user = await prisma.user.create({
    data: {
      email: testEmail,
      name: "Phase 12 Couple",
      passwordHash,
      emailVerifiedAt: new Date(),
    },
  });

  let workspaceId = "";
  try {
    const { workspace } = await createWorkspaceWithDefaults(user.id, {
      partner1Name: "Bima Sakti",
      partner2Name: "Kirana Larasati",
      registrationType: "KUA",
      estimatedGuests: 200,
      totalBudget: 100_000_000,
      currentSavings: 20_000_000,
      monthlySavingsTarget: 5_000_000,
      selectedTemplateCode: "midnight-gold",
    });
    workspaceId = workspace.id;

    // Seed an uploaded gallery item and RSVP to verify non-destructive switch
    const invBefore = await prisma.invitation.findUniqueOrThrow({
      where: { workspaceId },
      include: { template: true },
    });
    assert.equal(invBefore.template.code, "midnight-gold");

    await prisma.invitationMedia.create({
      data: {
        invitationId: invBefore.id,
        url: "/demo/garden-venue.jpg",
        mediaType: "GALLERY",
        caption: "Kenangan Taman",
      },
    });

    await prisma.rsvpResponse.create({
      data: {
        workspaceId,
        invitationId: invBefore.id,
        guestName: "Sahabat Lama",
        status: "ATTENDING",
        attendingCount: 2,
        message: "Selamat ya!",
      },
    });

    // FREE plan: allow switching to another FREE template (e.g., ivory-editorial)
    const freeTpl = await prisma.invitationTemplate.findUniqueOrThrow({
      where: { code: "ivory-editorial" },
    });
    await requireInvitationTemplateAllowed(workspaceId, freeTpl.id);

    // Non-destructive switch
    await prisma.invitation.update({
      where: { id: invBefore.id },
      data: { templateId: freeTpl.id },
    });

    const invAfterSwitch = await prisma.invitation.findUniqueOrThrow({
      where: { id: invBefore.id },
      include: { media: true, rsvpResponses: true, template: true },
    });
    assert.equal(invAfterSwitch.id, invBefore.id);
    assert.equal(invAfterSwitch.template.code, "ivory-editorial");
    assert.equal(invAfterSwitch.partner1FullName, "Bima Sakti");
    assert.equal(invAfterSwitch.media.length, 1);
    assert.equal(invAfterSwitch.rsvpResponses.length, 1);

    // FREE plan: reject PREMIUM template (e.g., royal-burgundy)
    const premiumTpl = await prisma.invitationTemplate.findUniqueOrThrow({
      where: { code: "royal-burgundy" },
    });
    let rejected = false;
    try {
      await requireInvitationTemplateAllowed(workspaceId, premiumTpl.id);
    } catch (err) {
      assert.ok(err instanceof EntitlementError);
      assert.equal(err.status, 403);
      rejected = true;
    }
    assert.ok(rejected, "Paket FREE harus menolak template Premium.");

    // Upgrade workspace to PREMIUM_MONTHLY -> must now allow royal-burgundy
    const premiumPlan = await prisma.subscriptionPlan.findUniqueOrThrow({
      where: { code: "PREMIUM_MONTHLY" },
    });
    await prisma.subscription.updateMany({
      where: { workspaceId, isCurrent: true },
      data: { isCurrent: false },
    });
    await prisma.subscription.create({
      data: {
        workspaceId,
        planId: premiumPlan.id,
        status: "ACTIVE",
        isCurrent: true,
        startedAt: new Date(),
        expiresAt: addDays(new Date(), 365),
      },
    });

    await requireInvitationTemplateAllowed(workspaceId, premiumTpl.id);

    // Persist STUDIO_CONFIG section
    await prisma.invitationSection.upsert({
      where: {
        invitationId_sectionKey: {
          invitationId: invBefore.id,
          sectionKey: "STUDIO_CONFIG",
        },
      },
      create: {
        invitationId: invBefore.id,
        sectionKey: "STUDIO_CONFIG",
        title: "Creative Studio Configuration",
        content: JSON.stringify({
          openingStyle: "cinematic-reveal",
          decorationStyle: "ornate",
          textColor: "#FAF8F5",
        }),
      },
      update: {},
    });

    const loadedSection = await prisma.invitationSection.findUniqueOrThrow({
      where: {
        invitationId_sectionKey: {
          invitationId: invBefore.id,
          sectionKey: "STUDIO_CONFIG",
        },
      },
    });
    const studioRead = parseStudioCustomization(loadedSection.content);
    assert.equal(studioRead.openingStyle, "cinematic-reveal");
    assert.equal(studioRead.decorationStyle, "ornate");

    console.log("Phase 12 Digital Invitation tests passed!");
  } finally {
    if (workspaceId) {
      await prisma.weddingWorkspace.delete({ where: { id: workspaceId } }).catch(() => {});
    }
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
  }
}

runTests()
  .catch((err) => {
    console.error("Phase 12 test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
