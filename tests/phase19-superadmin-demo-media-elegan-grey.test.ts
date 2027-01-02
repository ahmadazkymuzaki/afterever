import "dotenv/config";
import assert from "node:assert/strict";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";
import { storageProvider } from "../src/lib/storage";
import { getDemoInvitationData } from "../src/lib/invitations/demo-fixture";
import { ensureAll50TemplatesInDb } from "../src/lib/invitations/sync-templates";
import {
  INVITATION_TEMPLATES,
  resolveTemplateDefinition,
} from "../src/lib/invitations/templates-registry";
import {
  getTemplateDemoMap,
  resetTemplateDemoConfig,
  upsertTemplateDemoConfig,
} from "../src/lib/invitations/template-demo-service";
import {
  GLOBAL_DEMO_TEMPLATE_CODE,
  resolveTemplateDemoMedia,
} from "../src/lib/invitations/template-demo-types";
import { buildSrcSet } from "../src/lib/media/image-variants";
import { getContrastRatio } from "../src/lib/invitations/types";

// Minimal valid 1x1 PNG buffer (passes magic bytes check)
const ONE_PX_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cf000002050102a596413b0000000049454e44ae426082",
  "hex"
);

async function createTestDemoAsset(name: string) {
  const { storageKey } = await storageProvider.save({
    workspaceId: "platform",
    module: "demo-media",
    isPublic: true,
    buffer: ONE_PX_PNG,
    ext: ".png",
  });
  const asset = await prisma.platformDemoAsset.create({
    data: {
      originalName: name,
      storageKey,
      mimeType: "image/png",
      sizeBytes: ONE_PX_PNG.byteLength,
    },
  });
  return { id: asset.id, url: `/api/demo-media/${asset.id}`, storageKey };
}

async function runTests() {
  await ensureSqlitePragmas();
  console.log("Running Phase 19: Super Admin Demo Media & Elegan Grey Template Integration tests...");

  // 1. Verify Elegan Grey is registered, WCAG AA compliant, and synced to DB
  const eleganTpl = resolveTemplateDefinition("elegan-grey");
  assert.ok(eleganTpl, "Template elegan-grey harus terdaftar di katalog.");
  assert.equal(eleganTpl.renderEngine, "elegan-grey");
  assert.equal(eleganTpl.categoryId, "signature-editorial");
  assert.ok(
    getContrastRatio(eleganTpl.palette.text, eleganTpl.palette.background) >= 4.5,
    "Elegan Grey palette harus lulus kontras WCAG AA."
  );

  await ensureAll50TemplatesInDb(prisma, true);
  const dbElegan = await prisma.invitationTemplate.findUnique({
    where: { code: "elegan-grey" },
  });
  assert.ok(dbElegan, "Template elegan-grey harus tersinkron ke tabel invitation_templates.");

  // 2. Verify zero /demo/ static public paths are emitted when unconfigured
  for (const tpl of INVITATION_TEMPLATES) {
    const bundle = getDemoInvitationData(tpl);
    assert.ok(
      bundle.data.coverImageUrl && !bundle.data.coverImageUrl.startsWith("/demo/"),
      `coverImageUrl pada ${tpl.code} tidak boleh memakai /demo/ dari folder public`
    );
    assert.ok(
      bundle.data.partner1PhotoUrl && !bundle.data.partner1PhotoUrl.startsWith("/demo/"),
      `partner1PhotoUrl pada ${tpl.code} tidak boleh memakai /demo/ dari folder public`
    );
    assert.ok(
      bundle.data.partner2PhotoUrl && !bundle.data.partner2PhotoUrl.startsWith("/demo/"),
      `partner2PhotoUrl pada ${tpl.code} tidak boleh memakai /demo/ dari folder public`
    );
    for (const m of bundle.data.media) {
      assert.ok(
        !m.url.startsWith("/demo/"),
        `media galeri pada ${tpl.code} tidak boleh memakai /demo/ dari folder public`
      );
    }
  }
  console.log("PASS: Zero /public/demo/* static photo paths emitted across curated templates.");

  // 3. Verify responsive srcSet generation for /api/demo-media/<id>
  const srcSet = buildSrcSet("/api/demo-media/test_asset_123");
  assert.equal(
    srcSet,
    "/api/demo-media/test_asset_123?w=480 480w, /api/demo-media/test_asset_123?w=960 960w, /api/demo-media/test_asset_123?w=1600 1600w"
  );

  // 4. Test Super Admin Global Default + Per-Template Override + Orphan Disk Cleanup
  // Snapshot any existing admin config so we leave the DB untouched after test
  const prevGlobal = await prisma.templateDemoConfig.findUnique({
    where: { templateCode: GLOBAL_DEMO_TEMPLATE_CODE },
  });
  const prevElegan = await prisma.templateDemoConfig.findUnique({
    where: { templateCode: "elegan-grey" },
  });

  const globalCover = await createTestDemoAsset("global-cover.png");
  const globalGroom = await createTestDemoAsset("global-groom.png");
  const globalBride = await createTestDemoAsset("global-bride.png");
  const eleganCover = await createTestDemoAsset("elegan-custom-cover.png");
  const eleganGal1 = await createTestDemoAsset("elegan-gal-1.png");

  try {
    await resetTemplateDemoConfig("elegan-grey");
    await upsertTemplateDemoConfig({
      templateCode: GLOBAL_DEMO_TEMPLATE_CODE,
      input: {
        coverImageUrl: globalCover.url,
        partner1PhotoUrl: globalGroom.url,
        partner2PhotoUrl: globalBride.url,
        gallery: [{ id: "g1", url: globalCover.url, caption: "Global Galeri" }],
      },
    });

    // Without per-template override, Elegan Grey inherits Global Default
    const mapBeforeOverride = await getTemplateDemoMap(true);
    const inheritedResolved = resolveTemplateDemoMedia(eleganTpl, mapBeforeOverride);
    assert.equal(inheritedResolved.coverImageUrl, globalCover.url);
    assert.equal(inheritedResolved.partner1PhotoUrl, globalGroom.url);
    assert.equal(inheritedResolved.partner2PhotoUrl, globalBride.url);

    // Apply per-template override for cover & gallery
    await upsertTemplateDemoConfig({
      templateCode: "elegan-grey",
      input: {
        coverImageUrl: eleganCover.url,
        gallery: [{ id: "eg1", url: eleganGal1.url, caption: "Elegan Galeri 1" }],
      },
    });

    const map = await getTemplateDemoMap(true);

    // Elegan Grey uses its custom cover & gallery while inheriting Groom & Bride from Global Default
    const eleganBundle = getDemoInvitationData(eleganTpl, map);
    assert.equal(eleganBundle.data.coverImageUrl, eleganCover.url);
    assert.equal(eleganBundle.data.partner1PhotoUrl, globalGroom.url);
    assert.equal(eleganBundle.data.partner2PhotoUrl, globalBride.url);
    assert.equal(eleganBundle.data.media.length, 1);
    assert.equal(eleganBundle.data.media[0]?.url, eleganGal1.url);
    assert.equal(eleganBundle.data.partner1FullName, "Azky");
    assert.equal(eleganBundle.data.partner2FullName, "Izza");

    // Resetting Elegan Grey override deletes orphaned eleganCover & eleganGal1 assets cleanly
    await resetTemplateDemoConfig("elegan-grey");
    const orphanCheck = await prisma.platformDemoAsset.findUnique({
      where: { id: eleganCover.id },
    });
    assert.equal(orphanCheck, null, "Orphaned PlatformDemoAsset harus otomatis dibersihkan saat override direset.");

    await resetTemplateDemoConfig(GLOBAL_DEMO_TEMPLATE_CODE);
    const globalOrphanCheck = await prisma.platformDemoAsset.findUnique({
      where: { id: globalCover.id },
    });
    assert.equal(globalOrphanCheck, null, "Orphaned Global PlatformDemoAsset harus dibersihkan.");
    console.log("PASS: Super Admin Global Default + Per-Template Override + Orphan Cleanup verified.");
  } finally {
    // Restore previous configs if any existed
    if (prevGlobal) {
      await prisma.templateDemoConfig.upsert({
        where: { templateCode: GLOBAL_DEMO_TEMPLATE_CODE },
        create: prevGlobal,
        update: prevGlobal,
      });
    }
    if (prevElegan) {
      await prisma.templateDemoConfig.upsert({
        where: { templateCode: "elegan-grey" },
        create: prevElegan,
        update: prevElegan,
      });
    }
  }

  console.log("ALL PHASE 19 TESTS PASSED!");
}

runTests()
  .catch((err) => {
    console.error("PHASE 19 TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
