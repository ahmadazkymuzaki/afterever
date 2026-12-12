import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "../src/lib/auth";
import { getDemoInvitationData } from "../src/lib/invitations/demo-fixture";
import { adaptInvitationTo3DWorld } from "../src/lib/invitations/experience-3d/InvitationDataAdapter";
import {
  AdaptiveFpsMonitor,
  getQualityProfile,
  resolveInitialQualityPreset,
} from "../src/lib/invitations/experience-3d/PerformanceManager";
import {
  PLAYER_EYE_HEIGHT,
  PLAYER_RADIUS,
  ROYAL_WEDDING_MANSION_PORTALS,
  ROYAL_WEDDING_MANSION_ROOMS,
  ROYAL_WEDDING_MANSION_WORLD,
  clampPlayerMovement,
  getAdjacentRooms,
  resolveCurrentRoom,
} from "../src/lib/invitations/experience-3d/RoomNavigation";
import { ensureAll50TemplatesInDb } from "../src/lib/invitations/sync-templates";
import {
  INVITATION_TEMPLATES,
  TEMPLATE_CATEGORIES,
  resolveTemplateDefinition,
} from "../src/lib/invitations/templates-registry";
import {
  ALL_MANSION_ROOMS,
  DEFAULT_STUDIO_CUSTOMIZATION,
  getContrastRatio,
  parseStudioCustomization,
} from "../src/lib/invitations/types";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";

const PORT = 3113;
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

async function loginCookie(email: string, password: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login for ${email} must return 200`);
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = setCookie.match(/everafter_session=([^;]+)/);
  assert.ok(match?.[1], `Session cookie missing for ${email}`);
  return `everafter_session=${match[1]}`;
}

async function runTests() {
  await ensureSqlitePragmas();
  console.log("Running Phase 17: EverAfter 3D Royal Wedding Mansion tests...");

  // 1. Verify modular architecture files exist on disk
  const requiredModules = [
    "src/components/invitations/mansion-3d/ExperienceEngine.tsx",
    "src/components/invitations/mansion-3d/SceneManager.tsx",
    "src/components/invitations/mansion-3d/WorldLoader.tsx",
    "src/components/invitations/mansion-3d/FirstPersonController.tsx",
    "src/components/invitations/mansion-3d/InteractionManager.tsx",
    "src/components/invitations/mansion-3d/CameraTransition.tsx",
    "src/components/invitations/mansion-3d/InvitationUI.tsx",
    "src/components/invitations/mansion-3d/MansionExperienceBoundary.tsx",
    "src/lib/invitations/experience-3d/RoomNavigation.ts",
    "src/lib/invitations/experience-3d/AudioManager.ts",
    "src/lib/invitations/experience-3d/AssetManager.ts",
    "src/lib/invitations/experience-3d/PerformanceManager.ts",
    "src/lib/invitations/experience-3d/InvitationDataAdapter.ts",
  ];
  for (const rel of requiredModules) {
    const stat = await fs.stat(path.resolve(process.cwd(), rel));
    assert.ok(stat.isFile() && stat.size > 100, `Module ${rel} missing or empty`);
  }

  // Verify SceneManager covers all 9 interactive object types
  const sceneSrc = await fs.readFile(
    path.resolve(process.cwd(), "src/components/invitations/mansion-3d/SceneManager.tsx"),
    "utf8"
  );
  for (const kind of [
    '"door"',
    '"photo-frame"',
    '"couple-portrait"',
    '"timeline-node"',
    '"wedding-stage"',
    '"countdown"',
    '"rsvp-desk"',
    '"gift-box"',
    '"guestbook"',
  ]) {
    assert.ok(sceneSrc.includes(kind), `SceneManager must include interactive type ${kind}`);
  }

  // 2. Verify Template Registration & WCAG AA
  assert.equal(TEMPLATE_CATEGORIES.length, 23);
  assert.equal(INVITATION_TEMPLATES.length, 123);
  const mansionTpl = resolveTemplateDefinition("royal-wedding-mansion");
  assert.ok(mansionTpl, "royal-wedding-mansion must resolve");
  assert.equal(mansionTpl.experienceMode, "3d-world");
  assert.equal(mansionTpl.worldId, "royal-wedding-mansion");
  assert.equal(mansionTpl.isPremium, true);
  assert.ok(
    getContrastRatio(mansionTpl.palette.text, mansionTpl.palette.background) >= 4.5,
    "Royal Wedding Mansion palette must satisfy WCAG AA"
  );

  // 3. Verify All 5 Binary GLB v2 Assets in public/models/royal-wedding-mansion
  const glbNames = [
    "grand-chandelier.glb",
    "royal-arch-door.glb",
    "pedestal-display.glb",
    "wedding-stage-canopy.glb",
    "floral-urn.glb",
  ];
  for (const name of glbNames) {
    const filePath = path.resolve(process.cwd(), "public/models/royal-wedding-mansion", name);
    const buf = await fs.readFile(filePath);
    assert.ok(buf.length >= 1024, `${name} must be >= 1 KB`);
    assert.equal(buf.readUInt32LE(0), 0x46546c67, `${name} must have glTF magic`);
    assert.equal(buf.readUInt32LE(4), 2, `${name} must be glTF version 2`);
    assert.equal(buf.readUInt32LE(8), buf.length, `${name} total byteLength mismatch`);
    const jsonLen = buf.readUInt32LE(12);
    assert.equal(buf.readUInt32LE(16), 0x4e4f534a, `${name} first chunk must be JSON`);
    const parsedGltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8")) as {
      meshes?: unknown[];
      materials?: unknown[];
    };
    assert.ok((parsedGltf.meshes?.length ?? 0) >= 1, `${name} must have meshes`);
    assert.ok((parsedGltf.materials?.length ?? 0) >= 1, `${name} must have materials`);
  }

  // 4. Verify 8 Rooms, Portals & Collision/Navigation Rules
  assert.equal(ALL_MANSION_ROOMS.length, 8);
  assert.equal(ROYAL_WEDDING_MANSION_WORLD.portals.length, 7);
  for (const rId of ALL_MANSION_ROOMS) {
    const room = ROYAL_WEDDING_MANSION_ROOMS[rId];
    const [sx, sy, sz] = room.spawnPosition;
    assert.equal(sy, PLAYER_EYE_HEIGHT);
    assert.ok(
      sx >= room.bounds.minX + PLAYER_RADIUS && sx <= room.bounds.maxX - PLAYER_RADIUS,
      `Spawn X out of bounds for ${rId}`
    );
    assert.ok(
      sz >= room.bounds.minZ + PLAYER_RADIUS && sz <= room.bounds.maxZ - PLAYER_RADIUS,
      `Spawn Z out of bounds for ${rId}`
    );
    assert.equal(resolveCurrentRoom(sx, sz), rId);
  }
  assert.ok(getAdjacentRooms("grand-lobby").includes("wedding-hall"));

  // Wall collision prevents walking out of bounds
  const allOpen = new Set(ROYAL_WEDDING_MANSION_PORTALS.map((p) => p.id));
  const allEnabled = new Set(ALL_MANSION_ROOMS);
  const clampedOut = clampPlayerMovement([0, PLAYER_EYE_HEIGHT, 5], [50, PLAYER_EYE_HEIGHT, 5], PLAYER_RADIUS, allOpen, allEnabled);
  assert.ok(clampedOut[0] < 10, "Player must be clamped inside entrance bounds");

  // Doorway portal allows seamless cross-room movement from entrance into lobby
  const walkedThroughDoor = clampPlayerMovement(
    [0, PLAYER_EYE_HEIGHT, -11.4],
    [0, PLAYER_EYE_HEIGHT, -12.6],
    PLAYER_RADIUS,
    allOpen,
    allEnabled
  );
  assert.equal(walkedThroughDoor[2], -12.6, "Open doorway must allow transition to Grand Lobby");

  // Disabled room blocks walking across threshold
  const noGarden = new Set(ALL_MANSION_ROOMS.filter((r) => r !== "garden-area"));
  const blockedGarden = clampPlayerMovement(
    [0, PLAYER_EYE_HEIGHT, -55.4],
    [0, PLAYER_EYE_HEIGHT, -56.6],
    PLAYER_RADIUS,
    allOpen,
    noGarden
  );
  assert.equal(blockedGarden[2], -55.4, "Disabled room must block movement through doorway");

  // 5. Verify PerformanceManager presets & adaptive scaler
  assert.equal(
    resolveInitialQualityPreset("auto", {
      hardwareConcurrency: 2,
      deviceMemory: 2,
      innerWidth: 375,
      userAgent: "Mozilla/5.0 (Linux; Android 11) Mobile",
    }),
    "low"
  );
  assert.equal(
    resolveInitialQualityPreset("auto", {
      hardwareConcurrency: 12,
      deviceMemory: 16,
      innerWidth: 1440,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    }),
    "high"
  );
  assert.equal(getQualityProfile("low").shadows, false);
  assert.equal(getQualityProfile("medium").shadows, true);
  assert.equal(getQualityProfile("high").enableReflections, true);

  const fpsMonitor = new AdaptiveFpsMonitor();
  let downgraded: string | null = null;
  for (let i = 0; i < 120; i++) {
    const rec = fpsMonitor.recordFrame(0.06, "high"); // ~16.6 FPS sustained
    if (rec) {
      downgraded = rec;
      break;
    }
  }
  assert.equal(downgraded, "medium", "Sustained low FPS must trigger adaptive downgrade");

  // 6. Verify InvitationDataAdapter dynamic mapping
  const demoBundle = getDemoInvitationData(mansionTpl);
  const adapted = adaptInvitationTo3DWorld(
    demoBundle.data,
    demoBundle.studioConfig,
    demoBundle.personalizedGuest,
    "demo"
  );
  assert.ok(adapted.coupleTitle.includes(demoBundle.data.partner1FullName));
  assert.ok(adapted.storyChapters.length >= 2);
  assert.ok(adapted.galleryFrames.length >= 4);
  assert.equal(adapted.events.length, 2);

  await ensureAll50TemplatesInDb(prisma, true);

  // 7. Live Production HTTP E2E + Entitlement + Creative Studio + RSVP + Tenant Isolation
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

  let freeWsId = "";
  let freeUserId = "";
  let premWsId = "";
  let premUserId = "";
  let rsvpId = "";

  try {
    await waitForServer(`${BASE_URL}/`);

    // 7a. Demo route + static GLB models over HTTP
    const demoRes = await fetch(`${BASE_URL}/demo/royal-wedding-mansion`);
    assert.equal(demoRes.status, 200, "/demo/royal-wedding-mansion must return 200");
    const demoHtml = await demoRes.text();
    assert.ok(demoHtml.includes("Royal Wedding Mansion"), "Demo HTML must include template name");

    for (const name of glbNames) {
      const glbRes = await fetch(`${BASE_URL}/models/royal-wedding-mansion/${name}`);
      assert.equal(glbRes.status, 200, `/models/royal-wedding-mansion/${name} must return 200`);
    }
    console.log("PASS: Demo route & all 5 binary GLB assets served HTTP 200");

    // 7b. Free workspace blocked from premium 3D template (403); Premium allowed + Studio 3D persisted
    const pw = "Phase17Mansion123!";
    const pwHash = await hashPassword(pw);

    const freeUser = await prisma.user.create({
      data: {
        email: `p17-free-${Date.now()}@everafter.test`,
        name: "Phase 17 Free",
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
      },
    });
    freeUserId = freeUser.id;
    const freeCreated = await createWorkspaceWithDefaults(freeUser.id, {
      partner1Name: "Bayu",
      partner2Name: "Rani",
      registrationType: "KUA",
      estimatedGuests: 80,
      totalBudget: 50_000_000,
      currentSavings: 10_000_000,
      monthlySavingsTarget: 2_000_000,
    });
    freeWsId = freeCreated.workspace.id;

    const premUser = await prisma.user.create({
      data: {
        email: `p17-prem-${Date.now()}@everafter.test`,
        name: "Phase 17 Premium",
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
      },
    });
    premUserId = premUser.id;
    const premCreated = await createWorkspaceWithDefaults(premUser.id, {
      partner1Name: "Arjuna",
      partner2Name: "Kirana",
      registrationType: "KUA",
      estimatedGuests: 240,
      totalBudget: 200_000_000,
      currentSavings: 80_000_000,
      monthlySavingsTarget: 10_000_000,
    });
    premWsId = premCreated.workspace.id;

    // Upgrade premWs to active PREMIUM subscription
    const premPlan = await prisma.subscriptionPlan.findFirstOrThrow({
      where: { tier: "PREMIUM", isActive: true },
    });
    await prisma.subscription.updateMany({
      where: { workspaceId: premWsId },
      data: {
        planId: premPlan.id,
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 90 * 86_400_000),
      },
    });

    const dbMansion = await prisma.invitationTemplate.findUniqueOrThrow({
      where: { code: "royal-wedding-mansion" },
    });

    const freeCookie = await loginCookie(freeUser.email, pw);
    const blockedRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: freeCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ templateId: dbMansion.id }),
    });
    assert.equal(blockedRes.status, 403, "FREE tier must be blocked from selecting 3D Mansion template");

    const premCookie = await loginCookie(premUser.email, pw);

    // Invalid out-of-bounds speed rejected by Zod
    const badSpeedRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: premCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        studioConfig: {
          ...DEFAULT_STUDIO_CUSTOMIZATION,
          experience3d: {
            walkSpeedMultiplier: 99,
          },
        },
      }),
    });
    assert.equal(badSpeedRes.status, 400, "Out-of-bounds 3D config must be rejected (400)");

    // Valid Premium save with 3D Studio config
    const saveRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: premCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        templateId: dbMansion.id,
        isPublished: true,
        partner1FullName: "Arjuna Pratama",
        partner2FullName: "Kirana Putri",
        bankName: "Bank Mandiri",
        bankAccountNo: "1230009998887",
        bankAccountName: "Arjuna Pratama",
        studioConfig: {
          ...DEFAULT_STUDIO_CUSTOMIZATION,
          openingStyle: "royal-gate",
          experience3d: {
            enabled: true,
            worldId: "royal-wedding-mansion",
            defaultQuality: "medium",
            openingHeadline: "Welcome to Arjuna & Kirana Mansion",
            decorPreset: "blush-velvet",
            giftShippingAddress: "Jl. Kemang Raya No. 88, Jakarta Selatan",
            enabledRooms: [
              "grand-entrance",
              "grand-lobby",
              "couple-gallery",
              "love-story",
              "wedding-hall",
              "rsvp-desk",
              "gift-corner",
            ],
            roomOrder: ALL_MANSION_ROOMS,
            startRoom: "grand-lobby",
            walkSpeedMultiplier: 1.3,
            lookSensitivity: 1.2,
            showControlHints: false,
            enableAmbientAnimations: true,
          },
        },
      }),
    });
    assert.equal(saveRes.status, 200, "Premium 3D Mansion studio save must return 200");

    const savedInv = await prisma.invitation.findUniqueOrThrow({
      where: { workspaceId: premWsId },
      include: { sections: true },
    });
    const parsedSaved = parseStudioCustomization(
      savedInv.sections.find((s) => s.sectionKey === "STUDIO_CONFIG")?.content
    );
    assert.equal(parsedSaved.experience3d?.decorPreset, "blush-velvet");
    assert.equal(parsedSaved.experience3d?.startRoom, "grand-lobby");
    assert.equal(parsedSaved.experience3d?.walkSpeedMultiplier, 1.3);
    assert.equal(parsedSaved.experience3d?.giftShippingAddress, "Jl. Kemang Raya No. 88, Jakarta Selatan");
    assert.equal(parsedSaved.experience3d?.enabledRooms.includes("garden-area"), false);

    // 7c. Public /i/<slug> & /i/<slug>/rsvp + real RSVP persistence + cross-tenant token block
    const pubRes = await fetch(`${BASE_URL}/i/${savedInv.slug}`);
    assert.equal(pubRes.status, 200, "Public 3D invitation /i/<slug> must return 200");
    const pubHtml = await pubRes.text();
    assert.ok(pubHtml.includes("Arjuna Pratama"), "Public invitation must contain couple name from DB");

    const rsvpPageRes = await fetch(`${BASE_URL}/i/${savedInv.slug}/rsvp`);
    assert.equal(rsvpPageRes.status, 200, "Fallback /i/<slug>/rsvp must return 200");

    // Cross-tenant guest token must fail 403
    const crossGuestTokenRes = await fetch(
      `${BASE_URL}/api/public/invitations/${savedInv.slug}/rsvp`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestToken: "FOREIGN-FAKE-TOKEN",
          guestName: "Tamu Lintas Tenant",
          status: "ATTENDING",
          attendingCount: 1,
        }),
      }
    );
    assert.equal(crossGuestTokenRes.status, 403, "Foreign guest token must be rejected (403)");

    // Valid RSVP submission persists into DB
    const validRsvpRes = await fetch(
      `${BASE_URL}/api/public/invitations/${savedInv.slug}/rsvp`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName: "Phase17 Tamu Mansion",
          status: "ATTENDING",
          attendingCount: 2,
          message: "Selamat Arjuna & Kirana! Mansion 3D-nya megah sekali.",
        }),
      }
    );
    assert.equal(validRsvpRes.status, 201, "Public RSVP from 3D Mansion must return 201");
    const validRsvpJson = (await validRsvpRes.json()) as { rsvp: { id: string } };
    rsvpId = validRsvpJson.rsvp.id;

    const dbRsvp = await prisma.rsvpResponse.findUnique({ where: { id: rsvpId } });
    assert.ok(dbRsvp && dbRsvp.workspaceId === premWsId, "RSVP must bind to correct tenant workspace");

    console.log("PASS: Entitlements, Studio 3D persistence, Public 3D /i/[slug], RSVP & tenant isolation verified!");
  } finally {
    if (child.pid) {
      try {
        if (process.platform === "win32") {
          execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
        } else {
          child.kill("SIGTERM");
        }
      } catch {
        // already exited
      }
    }
    if (rsvpId) await prisma.rsvpResponse.delete({ where: { id: rsvpId } }).catch(() => {});
    if (premWsId) await prisma.weddingWorkspace.delete({ where: { id: premWsId } }).catch(() => {});
    if (freeWsId) await prisma.weddingWorkspace.delete({ where: { id: freeWsId } }).catch(() => {});
    if (premUserId) await prisma.user.delete({ where: { id: premUserId } }).catch(() => {});
    if (freeUserId) await prisma.user.delete({ where: { id: freeUserId } }).catch(() => {});
  }
}

runTests()
  .catch((err) => {
    console.error("Phase 17 test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
