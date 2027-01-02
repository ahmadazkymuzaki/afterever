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
  resolveTemplateOrDefault,
} from "../src/lib/invitations/templates-registry";
import {
  getContrastRatio,
  isSafeExternalHttpUrl,
  normalizeHex,
  parseStudioCustomization,
} from "../src/lib/invitations/types";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";

async function runTests() {
  await ensureSqlitePragmas();
  console.log("Running Phase 12: Digital Wedding Invitation Platform tests...");

  // 1. Validate curated template registry (sole bespoke foundation: elegan-grey)
  assert.equal(TEMPLATE_CATEGORIES.length, 1, "Harus tepat 1 kategori kurasi (Signature Editorial).");
  assert.equal(INVITATION_TEMPLATES.length, 1, "Harus tepat 1 template aktif (elegan-grey).");
  assert.equal(INVITATION_TEMPLATES[0]?.code, "elegan-grey");

  const seenCodes = new Set<string>();
  const seenNames = new Set<string>();
  let freeCount = 0;
  let premiumCount = 0;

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

    if (tpl.isPremium) premiumCount += 1;
    else freeCount += 1;
  }

  assert.equal(freeCount, 1, "elegan-grey adalah template Gratis.");
  assert.equal(premiumCount, 0, "Belum ada template Premium aktif.");

  // 2. Legacy Alias & Unknown Code Resolution
  assert.equal(resolveTemplateDefinition("elegan-grey")?.code, "elegan-grey");
  assert.equal(resolveTemplateDefinition("interactive-village")?.code, "elegan-grey");
  assert.equal(resolveTemplateDefinition("classic-ivory")?.code, "elegan-grey");
  assert.equal(resolveTemplateDefinition("sage-botanical")?.code, "elegan-grey");
  assert.equal(resolveTemplateDefinition("modern-editorial")?.code, "elegan-grey");
  assert.equal(resolveTemplateDefinition("unknown-fake-template"), null);
  assert.equal(resolveTemplateOrDefault("unknown-fake-template").code, "elegan-grey");

  // 3. Music Library & Browser URL Safety
  assert.equal(EVERAFTER_MUSIC_LIBRARY.length, 10);
  for (const track of EVERAFTER_MUSIC_LIBRARY) {
    assert.equal(isValidLibraryMusicUrl(track.url), true);
  }
  assert.equal(isValidLibraryMusicUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalHttpUrl("https://maps.google.com/?q=-6.2,106.8"), true);
  assert.equal(isSafeExternalHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalHttpUrl("data:text/html,hi"), false);

  // 4. Static Read-Only Demo Fixture Coverage
  for (const tpl of INVITATION_TEMPLATES) {
    const demo = getDemoInvitationData(tpl);
    assert.equal(demo.data.slug, `demo-${tpl.code}`);
    assert.equal(demo.data.partner1FullName, "Azky");
    assert.equal(demo.data.partner2FullName, "Izza");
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

  // 6. DB Sync Migration, Free vs Premium Entitlements, Non-Destructive Switch & STUDIO_CONFIG
  await ensureAll50TemplatesInDb(prisma, true);
  const allDbTemplates = await prisma.invitationTemplate.findMany();
  assert.equal(
    allDbTemplates.length,
    INVITATION_TEMPLATES.length,
    "DB invitation_templates harus hanya berisi template aktif yang telah dikurasi."
  );
  assert.equal(allDbTemplates[0]?.code, "elegan-grey");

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
  let tempPremiumTplId = "";
  try {
    const { workspace } = await createWorkspaceWithDefaults(user.id, {
      partner1Name: "Bima Sakti",
      partner2Name: "Kirana Larasati",
      registrationType: "KUA",
      estimatedGuests: 200,
      totalBudget: 100_000_000,
      currentSavings: 20_000_000,
      monthlySavingsTarget: 5_000_000,
      selectedTemplateCode: "elegan-grey",
    });
    workspaceId = workspace.id;

    const invBefore = await prisma.invitation.findUniqueOrThrow({
      where: { workspaceId },
      include: { template: true },
    });
    assert.equal(invBefore.template.code, "elegan-grey");

    await prisma.invitationMedia.create({
      data: {
        invitationId: invBefore.id,
        url: "/api/demo-media/sample",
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

    // FREE plan: allow FREE template (elegan-grey)
    await requireInvitationTemplateAllowed(workspaceId, invBefore.template.id);

    // Create a temporary premium template row to verify entitlement guard & non-destructive switch
    const premiumTpl = await prisma.invitationTemplate.create({
      data: {
        code: `temp-premium-${Date.now()}`,
        name: "Temp Premium Test",
        description: "Temporary premium template for entitlement verification",
        previewColor: "#FAF8F5",
        accentColor: "#928573",
        fontHeading: "Playfair Display",
        fontBody: "Playfair Display",
        isPremium: true,
      },
    });
    tempPremiumTplId = premiumTpl.id;

    let rejected = false;
    try {
      await requireInvitationTemplateAllowed(workspaceId, premiumTpl.id);
    } catch (err) {
      assert.ok(err instanceof EntitlementError);
      assert.equal(err.status, 403);
      rejected = true;
    }
    assert.ok(rejected, "Paket FREE harus menolak template Premium.");

    // Upgrade workspace to PREMIUM_MONTHLY -> must now allow premium template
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

    // Non-destructive switch to premiumTpl, then verify ensureAll50TemplatesInDb safely migrates back to elegan-grey!
    await prisma.invitation.update({
      where: { id: invBefore.id },
      data: { templateId: premiumTpl.id },
    });

    await ensureAll50TemplatesInDb(prisma, true);
    tempPremiumTplId = ""; // deleted cleanly by sync after re-pointing!

    const invAfterSync = await prisma.invitation.findUniqueOrThrow({
      where: { id: invBefore.id },
      include: { media: true, rsvpResponses: true, template: true },
    });
    assert.equal(invAfterSync.template.code, "elegan-grey");
    assert.equal(invAfterSync.partner1FullName, "Bima Sakti");
    assert.equal(invAfterSync.media.length, 1);
    assert.equal(invAfterSync.rsvpResponses.length, 1);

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
    if (tempPremiumTplId) {
      await prisma.invitationTemplate.delete({ where: { id: tempPremiumTplId } }).catch(() => {});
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
