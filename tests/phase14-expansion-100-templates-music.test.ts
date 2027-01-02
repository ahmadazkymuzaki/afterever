import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "../src/lib/auth";
import {
  EVERAFTER_ORIGINAL_TRACKS,
  QURAN_RECITATION_VERSES,
  ROMANTIC_INDONESIAN_INSPIRATION,
  isValidQuranAudioUrl,
} from "../src/lib/invitations/music-library";
import { ensureAll50TemplatesInDb } from "../src/lib/invitations/sync-templates";
import {
  INVITATION_TEMPLATES,
  OPENING_LABELS,
  TEMPLATE_CATEGORIES,
  isValidLibraryMusicUrl,
} from "../src/lib/invitations/templates-registry";
import {
  getContrastRatio,
  isSafeExternalHttpUrl,
  type DesignStyleId,
} from "../src/lib/invitations/types";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import { validateFileMagicBytes } from "../src/lib/storage";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";

const PORT = 3107;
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

function buildMinimalWavBuffer(): Buffer {
  // 44-byte valid PCM WAV header + 16 bytes of silence
  const buf = Buffer.alloc(60);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(52, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM subchunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(8000, 24); // sample rate
  buf.writeUInt32LE(8000, 28); // byte rate
  buf.writeUInt16LE(1, 32); // block align
  buf.writeUInt16LE(8, 34); // bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(16, 40);
  return buf;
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
  console.log("Running Phase 14: 100-Template Luxury Expansion & Music System tests...");

  // 1. Validate 124 Templates (50 Core + 50 Expansion + 20 Adventure + 1 3D Mansion + 3 Signature Editorial) & 23 Categories
  assert.equal(TEMPLATE_CATEGORIES.length, 23);
  assert.equal(INVITATION_TEMPLATES.length, 124);
  const newTemplates = INVITATION_TEMPLATES.filter((t) => t.isNew);
  const coreTemplates = INVITATION_TEMPLATES.filter((t) => !t.isNew);
  assert.equal(newTemplates.length, 74, "Harus tepat 74 template edisi ekspansi + adventure + 3D + signature (isNew: true).");
  assert.equal(coreTemplates.length, 50, "Harus tepat 50 template awal.");

  const stylesCovered = new Set<DesignStyleId>();
  const openingsCovered = new Set<string>();
  const seenCodes = new Set<string>();
  const seenNames = new Set<string>();
  for (const tpl of INVITATION_TEMPLATES) {
    assert.ok(!seenCodes.has(tpl.code), `Duplicate code: ${tpl.code}`);
    assert.ok(!seenNames.has(tpl.name), `Duplicate name: ${tpl.name}`);
    seenCodes.add(tpl.code);
    seenNames.add(tpl.name);
    const resolvedStyle =
      tpl.designStyle ??
      TEMPLATE_CATEGORIES.find((c) => c.id === tpl.categoryId)?.designStyle;
    if (resolvedStyle) {
      stylesCovered.add(resolvedStyle);
    }
    openingsCovered.add(tpl.openingType);
    const contrast = getContrastRatio(tpl.palette.text, tpl.palette.background);
    assert.ok(contrast >= 4.5, `WCAG AA fail on ${tpl.code}: ${contrast}`);
    assert.ok(tpl.openingType in OPENING_LABELS);
  }
  assert.equal(stylesCovered.size, 10, "Semua 10 DesignStyleId harus terwakili.");
  assert.equal(openingsCovered.size, 20, "Semua 20 OpeningAnimationType harus terwakili.");

  // 2. Music Library & Quran Integrity Rules
  assert.equal(EVERAFTER_ORIGINAL_TRACKS.length, 10);
  for (const track of EVERAFTER_ORIGINAL_TRACKS) {
    assert.equal(track.licenseStatus, "ROYALTY_FREE_ORIGINAL");
    assert.equal(isValidLibraryMusicUrl(track.url), true);
  }

  assert.equal(ROMANTIC_INDONESIAN_INSPIRATION.length, 15);
  for (const song of ROMANTIC_INDONESIAN_INSPIRATION) {
    assert.equal(song.licenseStatus, "INSPIRATION_ONLY");
    assert.equal(song.canSelectAudio, false);
    assert.equal(isSafeExternalHttpUrl(song.officialSpotifyUrl), true);
    assert.equal(isSafeExternalHttpUrl(song.officialYouTubeMusicUrl), true);
  }

  assert.equal(QURAN_RECITATION_VERSES.length, 5);
  assert.deepEqual(
    QURAN_RECITATION_VERSES.map((v) => v.id),
    ["ar-rum-21", "an-nisa-1", "al-furqan-74", "an-nahl-72", "al-baqarah-187"]
  );
  for (const v of QURAN_RECITATION_VERSES) {
    assert.equal(v.defaultLoop, false, `${v.id} defaultLoop must be false`);
    assert.ok(v.arabicText.trim().length > 10);
    assert.ok(v.indonesianTranslation.trim().length > 10);
    assert.equal(isValidQuranAudioUrl(v.audioUrl), true);
  }

  // 3. Storage Magic Bytes Validation (Audio + Rejection of spoofed HTML/JS)
  const wavBuf = buildMinimalWavBuffer();
  const mp3Id3Buf = Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const m4aBuf = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);
  const oggBuf = Buffer.from("OggS\x00\x02\x00\x00\x00\x00\x00\x00", "latin1");
  const fakeScriptBuf = Buffer.from("<script>alert(1)</script>");

  assert.doesNotThrow(() => validateFileMagicBytes(wavBuf, "audio/wav"));
  assert.doesNotThrow(() => validateFileMagicBytes(mp3Id3Buf, "audio/mpeg"));
  assert.doesNotThrow(() => validateFileMagicBytes(m4aBuf, "audio/mp4"));
  assert.doesNotThrow(() => validateFileMagicBytes(oggBuf, "audio/ogg"));
  assert.throws(() => validateFileMagicBytes(fakeScriptBuf, "audio/mpeg"));

  await ensureAll50TemplatesInDb(prisma, true);

  // 4. Spawn isolated production server & run live HTTP + E2E tests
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

  let wsAId = "";
  let wsBId = "";
  let userAId = "";
  let userBId = "";
  const uploadedDiskPaths: string[] = [];

  try {
    await waitForServer(`${BASE_URL}/`);

    // 4a. /templates returns 200 and advertises the registry's template count (never a hard-coded number)
    const templatesRes = await fetch(`${BASE_URL}/templates`);
    assert.equal(templatesRes.status, 200);
    const templatesHtml = await templatesRes.text();
    assert.ok(
      templatesHtml.includes(`${INVITATION_TEMPLATES.length} Template`),
      `Gallery /templates harus menampilkan ${INVITATION_TEMPLATES.length} Template`
    );

    // 4b. ALL 100 /demo/[code] pages return 200 cleanly (in batches of 10)
    for (let i = 0; i < INVITATION_TEMPLATES.length; i += 10) {
      const batch = INVITATION_TEMPLATES.slice(i, i + 10);
      await Promise.all(
        batch.map(async (tpl) => {
          const res = await fetch(`${BASE_URL}/demo/${tpl.code}`);
          assert.equal(res.status, 200, `/demo/${tpl.code} returned ${res.status}`);
        })
      );
    }
    console.log("PASS: All 100 /demo/[code] routes + /templates returned HTTP 200");

    // 4c. Create two isolated workspaces A & B
    const pw = "Phase14Secret123!";
    const pwHash = await hashPassword(pw);
    const ts = Date.now();
    const userA = await prisma.user.create({
      data: { email: `p14-a-${ts}@everafter.test`, name: "Couple A", passwordHash: pwHash, emailVerifiedAt: new Date() },
    });
    const userB = await prisma.user.create({
      data: { email: `p14-b-${ts}@everafter.test`, name: "Couple B", passwordHash: pwHash, emailVerifiedAt: new Date() },
    });
    userAId = userA.id;
    userBId = userB.id;

    const createdA = await createWorkspaceWithDefaults(userA.id, {
      partner1Name: "Arman",
      partner2Name: "Salsa",
      registrationType: "KUA",
      estimatedGuests: 150,
      totalBudget: 80_000_000,
      currentSavings: 15_000_000,
      monthlySavingsTarget: 5_000_000,
      selectedTemplateCode: "midnight-gold",
    });
    const createdB = await createWorkspaceWithDefaults(userB.id, {
      partner1Name: "Dika",
      partner2Name: "Nadia",
      registrationType: "KUA",
      estimatedGuests: 120,
      totalBudget: 60_000_000,
      currentSavings: 10_000_000,
      monthlySavingsTarget: 3_000_000,
      selectedTemplateCode: "midnight-gold",
    });
    wsAId = createdA.workspace.id;
    wsBId = createdB.workspace.id;

    const cookieA = await loginCookie(userA.email, pw);
    const cookieB = await loginCookie(userB.email, pw);

    // 4d. Reject spoofed MP3 upload
    const badAudioForm = new FormData();
    badAudioForm.set("module", "INVITATION");
    badAudioForm.set("file", new File([fakeScriptBuf], "fake.mp3", { type: "audio/mpeg" }));
    const badAudioRes = await fetch(`${BASE_URL}/api/files/upload`, {
      method: "POST",
      headers: { Cookie: cookieA },
      body: badAudioForm,
    });
    assert.equal(badAudioRes.status, 400, "Spoofed MP3 must be rejected with 400");

    // 4e. Upload valid WAV audio as Workspace A (even if client asks isPublic=true, server must force private)
    const audioForm = new FormData();
    audioForm.set("module", "INVITATION");
    audioForm.set("isPublic", "true");
    audioForm.set("file", new File([new Uint8Array(wavBuf)], "vow-theme.wav", { type: "audio/wav" }));
    const uploadRes = await fetch(`${BASE_URL}/api/files/upload`, {
      method: "POST",
      headers: { Cookie: cookieA },
      body: audioForm,
    });
    assert.equal(uploadRes.status, 201, "Valid WAV upload must succeed (201)");
    const uploadedJson = await uploadRes.json();
    assert.equal(uploadedJson.isPublic, false, "Audio uploads MUST force isPublic=false");
    assert.ok(uploadedJson.url.startsWith("/api/files/"), "Audio URL must point to private /api/files/[id]");

    const storedRecord = await prisma.storedFile.findUniqueOrThrow({ where: { id: uploadedJson.id } });
    assert.equal(storedRecord.isPublic, false);
    uploadedDiskPaths.push(path.resolve(process.cwd(), "storage", storedRecord.storageKey));

    // 4f. Public-media MUST NOT expose private audio
    const publicLeakRes = await fetch(`${BASE_URL}/api/public-media/${uploadedJson.id}`);
    assert.equal(publicLeakRes.status, 404, "Private audio must not be exposed on /api/public-media");

    // 4g. Workspace A owner can access & seek private audio; Workspace B gets 403
    const ownFileRes = await fetch(`${BASE_URL}${uploadedJson.url}`, { headers: { Cookie: cookieA } });
    assert.equal(ownFileRes.status, 200);
    const ownRangeRes = await fetch(`${BASE_URL}${uploadedJson.url}`, {
      headers: { Cookie: cookieA, Range: "bytes=0-15" },
    });
    assert.equal(ownRangeRes.status, 206, "Private audio must support HTTP 206 Range");

    const crossFileRes = await fetch(`${BASE_URL}${uploadedJson.url}`, { headers: { Cookie: cookieB } });
    assert.equal(crossFileRes.status, 403, "Workspace B must get 403 reading Workspace A audio");

    // 4h. Cross-tenant IDOR attempt referencing Workspace A audio inside Workspace B invitation must return 403
    const idorPatchRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: cookieB, "Content-Type": "application/json" },
      body: JSON.stringify({ musicUrl: uploadedJson.url }),
    });
    assert.equal(idorPatchRes.status, 403, "Cross-tenant musicUrl IDOR must return 403");

    // 4i. Workspace A saves musicUrl + publishes + streams publicly ONLY via /api/public/invitations/[slug]/audio
    const invA = await prisma.invitation.findUniqueOrThrow({ where: { workspaceId: wsAId } });
    const unpubAudioRes = await fetch(`${BASE_URL}/api/public/invitations/${invA.slug}/audio`);
    assert.equal(unpubAudioRes.status, 404, "Unpublished invitation must not stream audio publicly");

    const publishRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: cookieA, "Content-Type": "application/json" },
      body: JSON.stringify({
        isPublished: true,
        musicUrl: uploadedJson.url,
        musicTitle: "Lagu Pernikahan Pribadi",
        settings: { enableMusic: true },
        studioConfig: {
          musicMode: "upload",
          musicAutoplayAfterOpen: true,
          musicStartSeconds: 5,
          musicLoop: true,
          musicRightsConfirmed: true,
        },
      }),
    });
    assert.equal(publishRes.status, 200, "Workspace A publish with private audio must succeed");

    const pubAudioRes = await fetch(`${BASE_URL}/api/public/invitations/${invA.slug}/audio`);
    assert.equal(pubAudioRes.status, 200);
    assert.equal(pubAudioRes.headers.get("x-content-type-options"), "nosniff");

    const pubRangeRes = await fetch(`${BASE_URL}/api/public/invitations/${invA.slug}/audio`, {
      headers: { Range: "bytes=0-15" },
    });
    assert.equal(pubRangeRes.status, 206);

    // 4j. Non-destructive switch from old template (midnight-gold) to new FREE template (royal-palace-gold)
    const newFreeTpl = await prisma.invitationTemplate.findUniqueOrThrow({ where: { code: "royal-palace-gold" } });
    const switchRes = await fetch(`${BASE_URL}/api/invitations`, {
      method: "PATCH",
      headers: { Cookie: cookieA, "Content-Type": "application/json" },
      body: JSON.stringify({ templateId: newFreeTpl.id }),
    });
    assert.equal(switchRes.status, 200);
    const invAfterSwitch = await prisma.invitation.findUniqueOrThrow({
      where: { id: invA.id },
      include: { template: true },
    });
    assert.equal(invAfterSwitch.template.code, "royal-palace-gold");
    assert.equal(invAfterSwitch.partner1FullName, "Arman");
    assert.equal(invAfterSwitch.musicUrl, uploadedJson.url);

    console.log("PASS: Private audio storage, cross-workspace IDOR guards, Range streaming, and non-destructive 100-template switch verified!");
  } finally {
    child.kill();
    if (wsAId) await prisma.weddingWorkspace.delete({ where: { id: wsAId } }).catch(() => {});
    if (wsBId) await prisma.weddingWorkspace.delete({ where: { id: wsBId } }).catch(() => {});
    if (userAId) await prisma.user.delete({ where: { id: userAId } }).catch(() => {});
    if (userBId) await prisma.user.delete({ where: { id: userBId } }).catch(() => {});
    for (const p of uploadedDiskPaths) {
      await fs.unlink(p).catch(() => {});
    }
  }
}

runTests()
  .catch((err) => {
    console.error("Phase 14 test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
