import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "../src/lib/auth";
import { OtpError, requestOtpChallenge, verifyOtpChallenge } from "../src/lib/otp";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import {
  assertValidMasterEncryptionKey,
  encryptSecret,
  getEncryptionKeyStatus,
  SecretCryptoError,
} from "../src/lib/settings/crypto";
import { SETTING_DEFINITIONS } from "../src/lib/settings/registry";
import {
  clearPlatformSettingsCache,
  ensureCentralizedSettingsSeeded,
  updatePlatformSettings,
} from "../src/lib/settings/service";
import {
  BaileysGatewayEngine,
  CONNECTION_REPLACED_CODE,
  PLATFORM_GATEWAY_ID,
  type GatewayConnectionUpdate,
  type GatewaySocket,
} from "../src/lib/whatsapp/baileys-gateway";
import {
  clearEncryptedAuthState,
  flushPendingAuthWrites,
  getWhatsAppGatewaySessionDir,
  hasStoredEncryptedSession,
  SessionDecryptionError,
  useEncryptedFileAuthState,
  type EncryptedAuthStateDeps,
} from "../src/lib/whatsapp/encrypted-auth-state";
import {
  enqueueBaileysMessage,
  getGatewayStatusSummary,
  isBaileysGatewayConnected,
  requestGatewayCommand,
} from "../src/lib/whatsapp/gateway-client";
import { getGatewayLockFilePath } from "../src/lib/whatsapp/worker-lock";

const TEST_KEYS = [
  "whatsapp_enabled",
  "whatsapp_provider",
  "whatsapp_otp_use_template_api",
  "otp_cooldown_seconds",
  "otp_max_attempts",
  "notif_otp_whatsapp",
];

function createMockAuthDeps(): EncryptedAuthStateDeps {
  return {
    initAuthCreds: () => ({
      noiseKey: {
        public: Buffer.from("noise-pub-key"),
        private: Buffer.from("noise-priv-secret"),
      },
      pairingEphemeralKeyPair: {
        public: Buffer.from("eph-pub"),
        private: Buffer.from("eph-priv"),
      },
      advSecretKey: "ADV_TEST_SECRET_VALUE",
      registered: false,
    }),
    BufferJSON: {
      replacer: (_key: string, value: unknown) => {
        if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
          return { type: "Buffer", data: Buffer.from(value).toString("base64") };
        }
        return value;
      },
      reviver: (_key: string, value: unknown) => {
        if (
          value &&
          typeof value === "object" &&
          (value as { type?: string }).type === "Buffer" &&
          typeof (value as { data?: string }).data === "string"
        ) {
          return Buffer.from((value as { data: string }).data, "base64");
        }
        return value;
      },
    },
  };
}

class MockSocketController implements GatewaySocket {
  user?: { id?: string; name?: string };
  credsListener?: () => void | Promise<void>;
  connListener?: (u: GatewayConnectionUpdate) => void | Promise<void>;
  sentMessages: Array<{ jid: string; text: string }> = [];
  logoutCalled = false;
  ended = false;
  removedListeners: string[] = [];
  failNextSend: Error | null = null;

  ev = {
    on: (
      event: "creds.update" | "connection.update",
      listener:
        | ((u: GatewayConnectionUpdate) => void | Promise<void>)
        | (() => void | Promise<void>)
    ) => {
      if (event === "creds.update") {
        this.credsListener = listener as () => void | Promise<void>;
      } else {
        this.connListener = listener as (
          u: GatewayConnectionUpdate
        ) => void | Promise<void>;
      }
    },
    removeAllListeners: (event: string) => {
      this.removedListeners.push(event);
      if (event === "creds.update") this.credsListener = undefined;
      if (event === "connection.update") this.connListener = undefined;
    },
  };

  async sendMessage(jid: string, content: { text: string }) {
    if (this.failNextSend) {
      const err = this.failNextSend;
      this.failNextSend = null;
      throw err;
    }
    this.sentMessages.push({ jid, text: content.text });
    return { key: { id: `BAE5-${crypto.randomBytes(4).toString("hex")}` } };
  }

  async logout() {
    this.logoutCalled = true;
  }

  end() {
    this.ended = true;
  }

  async emitConnection(update: GatewayConnectionUpdate) {
    if (this.connListener) {
      await this.connListener(update);
    }
  }

  async emitCredsUpdate() {
    if (this.credsListener) {
      await this.credsListener();
    }
  }
}

async function runTests() {
  await ensureSqlitePragmas();
  await ensureCentralizedSettingsSeeded();

  const suffix = crypto.randomBytes(4).toString("hex");
  const prevEnv = {
    TRIPAY_CONFIG_ENCRYPTION_KEY: process.env.TRIPAY_CONFIG_ENCRYPTION_KEY,
    PLATFORM_ENCRYPTION_KEY: process.env.PLATFORM_ENCRYPTION_KEY,
    SESSION_SECRET: process.env.SESSION_SECRET,
  };

  const masterHexKey = crypto.randomBytes(32).toString("hex");
  const secondaryHexKey = crypto.randomBytes(32).toString("hex");

  const existingSnapshot = await prisma.platformSetting.findMany({
    where: { key: { in: TEST_KEYS } },
  });
  const existingGateway = await prisma.whatsAppGatewaySession.findUnique({
    where: { id: PLATFORM_GATEWAY_ID },
  });

  const passwordHash = await hashPassword("Phase10Test123!");
  const testUser = await prisma.user.create({
    data: {
      email: `phase10-${suffix}@test.everafter.id`,
      name: "Phase10 Baileys Tester",
      passwordHash,
      profile: {
        create: {
          phone: `62813${Math.floor(10000000 + Math.random() * 89999999)}`,
        },
      },
    },
    include: { profile: true },
  });

  const testSessionDir = getWhatsAppGatewaySessionDir(PLATFORM_GATEWAY_ID);
  const testLockFile = getGatewayLockFilePath(PLATFORM_GATEWAY_ID);
  const authDeps = createMockAuthDeps();

  let engine1: BaileysGatewayEngine | null = null;
  let engine2: BaileysGatewayEngine | null = null;

  try {
    // 1. Master encryption key empty, <32B, and equal to SESSION_SECRET rejected (no weak fallback!)
    delete process.env.TRIPAY_CONFIG_ENCRYPTION_KEY;
    delete process.env.PLATFORM_ENCRYPTION_KEY;
    process.env.SESSION_SECRET = "a".repeat(64);

    assert.equal(getEncryptionKeyStatus().valid, false);
    assert.equal(getEncryptionKeyStatus().source, "MISSING");
    assert.throws(
      () => assertValidMasterEncryptionKey(),
      (e: unknown) => e instanceof SecretCryptoError
    );
    assert.throws(
      () => encryptSecret("cannot-use-fallback"),
      (e: unknown) => e instanceof SecretCryptoError
    );

    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = "too-short-key";
    assert.equal(getEncryptionKeyStatus().valid, false);
    assert.equal(getEncryptionKeyStatus().source, "INVALID");
    assert.throws(
      () => assertValidMasterEncryptionKey(),
      (e: unknown) => e instanceof SecretCryptoError
    );

    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = process.env.SESSION_SECRET;
    assert.equal(getEncryptionKeyStatus().valid, false);
    assert.throws(
      () => assertValidMasterEncryptionKey(),
      (e: unknown) => e instanceof SecretCryptoError
    );

    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = masterHexKey;
    assert.equal(getEncryptionKeyStatus().valid, true);
    assert.equal(getEncryptionKeyStatus().dedicatedKey, true);
    assert.ok(assertValidMasterEncryptionKey().length === 32);
    console.log("PASS [1/14]: Empty, short & SESSION_SECRET-equal master keys strictly rejected");

    // Clean start
    await clearEncryptedAuthState(testSessionDir);
    await fs.unlink(testLockFile).catch(() => {});
    await prisma.whatsAppOutboundQueue.deleteMany({
      where: { userId: testUser.id },
    });
    await prisma.whatsAppGatewaySession.deleteMany({
      where: { id: PLATFORM_GATEWAY_ID },
    });

    // 2. Encrypted session persistence & failed decryption NEVER overwrites existing creds!
    const auth1 = await useEncryptedFileAuthState(testSessionDir, authDeps);
    await auth1.state.keys.set({
      session: { "628111111111@s.whatsapp.net": Buffer.from("signal-secret-abc") },
    });
    await auth1.saveCreds();

    const credsFilePath = path.join(testSessionDir, "creds.json.enc");
    const originalEncryptedCreds = await fs.readFile(credsFilePath, "utf8");
    assert.ok(originalEncryptedCreds.startsWith("v1:"));
    assert.ok(!originalEncryptedCreds.includes("ADV_TEST_SECRET_VALUE"));

    // Switch to wrong master key -> useEncryptedFileAuthState MUST throw SessionDecryptionError & NOT overwrite file!
    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = secondaryHexKey;
    await assert.rejects(
      () => useEncryptedFileAuthState(testSessionDir, authDeps),
      (e: unknown) => e instanceof SessionDecryptionError
    );
    const afterFailedDecrypt = await fs.readFile(credsFilePath, "utf8");
    assert.equal(
      afterFailedDecrypt,
      originalEncryptedCreds,
      "Failed decryption must NEVER overwrite existing creds.json.enc"
    );

    // Restore right key -> session reloads cleanly
    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = masterHexKey;
    const authReloaded = await useEncryptedFileAuthState(testSessionDir, authDeps);
    assert.equal(
      (authReloaded.state.creds as { advSecretKey?: string }).advSecretKey,
      "ADV_TEST_SECRET_VALUE"
    );
    console.log("PASS [2/14]: Failed session decryption throws cleanly without overwriting creds");

    // 7. Singleton Worker Lock (DB lease + exclusive file lock)
    const sockets1: MockSocketController[] = [];
    const sockets2: MockSocketController[] = [];
    let simulateDbConfirmFailure = false;

    engine1 = new BaileysGatewayEngine({
      sessionId: PLATFORM_GATEWAY_ID,
      sessionDir: testSessionDir,
      lockFilePath: testLockFile,
      instanceId: `worker-one-${suffix}`,
      qrTtlSeconds: 30,
      leaseTtlMs: 30_000,
      maxReconnectAttempts: 2,
      processingStaleMs: 500,
      authDeps,
      minMessageIntervalMs: 0,
      dbWriteHook: async (stage) => {
        if (stage === "confirm_sent" && simulateDbConfirmFailure) {
          throw new Error("Simulated SQLITE_BUSY after WhatsApp sendMessage");
        }
      },
      socketFactory: () => {
        const s = new MockSocketController();
        sockets1.push(s);
        return s;
      },
    });

    engine2 = new BaileysGatewayEngine({
      sessionId: PLATFORM_GATEWAY_ID,
      sessionDir: testSessionDir,
      lockFilePath: testLockFile,
      instanceId: `worker-two-${suffix}`,
      authDeps,
      socketFactory: () => {
        const s = new MockSocketController();
        sockets2.push(s);
        return s;
      },
    });

    assert.equal(await engine1.start(), true);
    assert.equal(engine1.hasSingletonLock(), true);
    assert.equal(await engine2.start(), false, "Second worker must NOT acquire singleton lock");
    assert.equal(engine2.hasSingletonLock(), false);
    assert.equal(sockets2.length, 0, "Second worker must NEVER open Baileys socket");
    console.log("PASS [7/14]: Singleton lock prevents two workers from opening concurrent sockets");

    // 14 (part A) & QR generation / MFA gating / QR expiry
    await requestGatewayCommand("CONNECT");
    await engine1.syncTick();
    assert.equal(sockets1.length, 1);

    const rawQr = `2@MockQr-${suffix}`;
    await sockets1[0].emitConnection({ qr: rawQr });
    assert.equal((await getGatewayStatusSummary({ includeDecryptedQr: false })).qrDataUrl, null);
    assert.ok(
      (await getGatewayStatusSummary({ includeDecryptedQr: true })).qrDataUrl?.startsWith(
        "data:image/png;base64,"
      )
    );

    await prisma.whatsAppGatewaySession.update({
      where: { id: PLATFORM_GATEWAY_ID },
      data: { qrExpiresAt: new Date(Date.now() - 1_000) },
    });
    await engine1.checkQrExpiry();
    assert.equal(sockets1[0].ended, true);
    assert.equal(sockets1.length, 2);
    assert.ok(sockets1[0].removedListeners.includes("connection.update"));

    sockets1[1].user = { id: "6281234567890:12@s.whatsapp.net", name: "EverAfter Gateway" };
    await sockets1[1].emitConnection({ connection: "open" });

    // 8. PM2 graceful stop flushes pending creds writes
    const slowCredsPromise = sockets1[1].emitCredsUpdate();
    await flushPendingAuthWrites();
    await slowCredsPromise;
    console.log("PASS [8/14]: Socket listener cleanup & encrypted auth write flush verified");

    // Configure settings for OTP tests
    await updatePlatformSettings(
      [
        { key: "whatsapp_enabled", value: "true" },
        { key: "whatsapp_provider", value: "BAILEYS_QR" },
        { key: "notif_otp_whatsapp", value: "true" },
        { key: "otp_cooldown_seconds", value: "15" },
        { key: "otp_max_attempts", value: "3" },
      ],
      testUser.id
    );

    // 3. Expired OTP is cancelled and NEVER sent!
    const expiredOtpRes = await enqueueBaileysMessage({
      toPhone: testUser.profile!.phone!,
      eventType: "OTP_ACCOUNT_VERIFY",
      textBody: "Kode expired 112233",
      isSensitive: true,
      expiresAt: new Date(Date.now() + 60_000),
      idempotencyKey: `expired-test-${suffix}`,
      userId: testUser.id,
    });
    assert.equal(expiredOtpRes.status, "QUEUED");
    await prisma.whatsAppOutboundQueue.update({
      where: { id: expiredOtpRes.queueId! },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    await engine1.processQueueBatch(5);
    assert.equal(
      sockets1[1].sentMessages.length,
      0,
      "Expired OTP must NEVER be passed to sock.sendMessage"
    );
    const cancelledExpRow = await prisma.whatsAppOutboundQueue.findUniqueOrThrow({
      where: { id: expiredOtpRes.queueId! },
    });
    assert.equal(cancelledExpRow.status, "CANCELLED");
    assert.equal(cancelledExpRow.encryptedPayload, "[CLEARED]");
    console.log("PASS [3/14]: Expired OTP cancelled before send & payload wiped");

    // 4. OTP at-most-once: failed/uncertain send NEVER retries and redacts OTP in logs
    sockets1[1].failNextSend = new Error("Network timeout sending OTP 654321");
    const uncertainOtp = await enqueueBaileysMessage({
      toPhone: testUser.profile!.phone!,
      eventType: "OTP_PHONE_VERIFY",
      textBody: "Kode Anda 654321",
      isSensitive: true,
      expiresAt: new Date(Date.now() + 300_000),
      idempotencyKey: `at-most-once-${suffix}`,
      userId: testUser.id,
    });
    assert.equal(uncertainOtp.status, "QUEUED");

    // Verify initial delivery log is QUEUED (not SENT!) and idempotencyKey prevents duplicate!
    const initLog = await prisma.messageDeliveryLog.findUniqueOrThrow({
      where: { id: uncertainOtp.deliveryLogId! },
    });
    assert.equal(initLog.status, "QUEUED");

    const dupEnqueue = await enqueueBaileysMessage({
      toPhone: testUser.profile!.phone!,
      eventType: "OTP_PHONE_VERIFY",
      textBody: "Kode Anda 654321",
      isSensitive: true,
      expiresAt: new Date(Date.now() + 300_000),
      idempotencyKey: `at-most-once-${suffix}`,
      userId: testUser.id,
    });
    assert.equal(dupEnqueue.queueId, uncertainOtp.queueId);

    await engine1.processQueueBatch(5);
    const failedOtpRow = await prisma.whatsAppOutboundQueue.findUniqueOrThrow({
      where: { id: uncertainOtp.queueId! },
    });
    assert.equal(failedOtpRow.status, "FAILED", "OTP must NOT return to PENDING for retry");
    assert.equal(failedOtpRow.maxAttempts, 1);
    assert.equal(failedOtpRow.encryptedPayload, "[CLEARED]");
    assert.ok(!failedOtpRow.errorMessage?.includes("654321"), "OTP digits must be redacted");
    console.log("PASS [4 & 14/14]: At-most-once OTP, QUEUED initial log, idempotency & redaction verified");

    // 5. Database failure AFTER WhatsApp accepted message -> reconcile WITHOUT resending!
    simulateDbConfirmFailure = true;
    const otpChallengeReq = await requestOtpChallenge({
      userId: testUser.id,
      recipientName: testUser.name,
      channel: "WHATSAPP",
      purpose: "PHONE_VERIFY",
      target: testUser.profile!.phone!,
      ipAddress: "127.0.0.88",
    });

    await engine1.processQueueBatch(5);
    assert.equal(
      sockets1[1].sentMessages.length,
      1,
      "WhatsApp accepted message once"
    );
    assert.equal(engine1.getRuntimeState().pendingReconciliations, 1);

    // Recover DB and run next tick -> reconciles to SENT without calling sendMessage a 2nd time!
    simulateDbConfirmFailure = false;
    await engine1.processQueueBatch(5);
    assert.equal(
      sockets1[1].sentMessages.length,
      1,
      "Reconciliation must NOT re-send message!"
    );
    assert.equal(engine1.getRuntimeState().pendingReconciliations, 0);

    const reconRow = await prisma.whatsAppOutboundQueue.findFirstOrThrow({
      where: { otpChallengeId: otpChallengeReq.challengeId },
    });
    assert.equal(reconRow.status, "SENT");
    assert.ok(reconRow.sentConfirmedAt);
    assert.equal(reconRow.encryptedPayload, "[CLEARED]");

    const otpCodeMatch = sockets1[1].sentMessages[0].text.match(/\b(\d{6})\b/);
    assert.ok(otpCodeMatch?.[1]);
    await verifyOtpChallenge({
      channel: "WHATSAPP",
      purpose: "PHONE_VERIFY",
      target: testUser.profile!.phone!,
      code: otpCodeMatch[1],
    });
    console.log("PASS [5/14]: Post-send DB failure reconciled safely without duplicate OTP delivery");

    // 6. Worker crash while queue item stuck in PROCESSING -> recovered cleanly as FAILED (never resent!)
    const crashedRow = await prisma.whatsAppOutboundQueue.create({
      data: {
        idempotencyKey: `crashed-proc-${suffix}`,
        eventType: "OTP_LOGIN",
        recipientPhone: testUser.profile!.phone!,
        encryptedPayload: encryptSecret(JSON.stringify({ textBody: "OTP 998877" })),
        isSensitive: true,
        maxAttempts: 1,
        status: "PROCESSING",
        processingStartedAt: new Date(Date.now() - 5_000),
        userId: testUser.id,
      },
    });
    const recoveredCount = await engine1.recoverStaleProcessingQueue();
    assert.equal(recoveredCount, 1);
    const afterRecover = await prisma.whatsAppOutboundQueue.findUniqueOrThrow({
      where: { id: crashedRow.id },
    });
    assert.equal(afterRecover.status, "FAILED");
    assert.equal(afterRecover.encryptedPayload, "[CLEARED]");
    console.log("PASS [6/14]: Stale PROCESSING row recovered safely without re-sending");

    // 13. Stale worker heartbeat causes gateway to be treated as offline!
    assert.equal(await isBaileysGatewayConnected(), true);
    await prisma.whatsAppGatewaySession.update({
      where: { id: PLATFORM_GATEWAY_ID },
      data: { workerHeartbeatAt: new Date(Date.now() - 120_000) },
    });
    assert.equal(await isBaileysGatewayConnected(), false);
    assert.equal((await getGatewayStatusSummary()).workerOnline, false);
    await assert.rejects(
      () =>
        requestOtpChallenge({
          userId: testUser.id,
          channel: "WHATSAPP",
          purpose: "LOGIN_OTP",
          target: testUser.profile!.phone!,
          ipAddress: "127.0.0.89",
        }),
      (e: unknown) => e instanceof OtpError && e.status === 503
    );
    await engine1.updateHeartbeat();
    console.log("PASS [13/14]: Stale heartbeat treated as offline & blocks OTP queueing");

    // 9. Bounded auto-reconnect (maxReconnectAttempts = 2) -> stops at ERROR
    for (let i = 0; i < 3; i++) {
      const idx = sockets1.length - 1;
      await sockets1[idx].emitConnection({
        connection: "close",
        lastDisconnect: { error: { output: { statusCode: 515 }, message: "Transient" } },
      });
      if (i < 2) {
        await new Promise((r) => setTimeout(r, 950));
      }
    }
    const maxRetryRow = await prisma.whatsAppGatewaySession.findUniqueOrThrow({
      where: { id: PLATFORM_GATEWAY_ID },
    });
    assert.equal(maxRetryRow.status, "ERROR");
    assert.equal(maxRetryRow.desiredState, "DISCONNECTED");

    // Ensure syncTick does NOT trigger 1-second loop on ERROR
    const countBeforeTick = sockets1.length;
    await engine1.syncTick();
    assert.equal(sockets1.length, countBeforeTick);
    console.log("PASS [9/14]: Reconnect stops cleanly at MAX_RECONNECT_ATTEMPTS");

    // 10. Error 440 connectionReplaced -> ERROR immediately without reconnect loop
    await requestGatewayCommand("CONNECT");
    await engine1.syncTick();
    const sock440 = sockets1[sockets1.length - 1];
    sock440.user = { id: "6281234567890:20@s.whatsapp.net", name: "EverAfter" };
    await sock440.emitConnection({ connection: "open" });

    const before440Count = sockets1.length;
    await sock440.emitConnection({
      connection: "close",
      lastDisconnect: {
        error: { output: { statusCode: CONNECTION_REPLACED_CODE }, message: "conflict" },
      },
    });
    const row440 = await prisma.whatsAppGatewaySession.findUniqueOrThrow({
      where: { id: PLATFORM_GATEWAY_ID },
    });
    assert.equal(row440.status, "ERROR");
    assert.equal(row440.desiredState, "DISCONNECTED");
    await engine1.syncTick();
    assert.equal(sockets1.length, before440Count, "440 must NOT auto-reconnect");
    console.log("PASS [10/14]: 440 connectionReplaced halts reconnect safely");

    // 11. DISCONNECT while active socket -> online worker closes/logs out socket BEFORE wiping session
    await requestGatewayCommand("CONNECT");
    await engine1.syncTick();
    const sockDisc = sockets1[sockets1.length - 1];
    sockDisc.user = { id: "6281234567890:21@s.whatsapp.net", name: "EverAfter" };
    await sockDisc.emitConnection({ connection: "open" });
    await sockDisc.emitCredsUpdate();
    assert.equal(await hasStoredEncryptedSession(testSessionDir), true);

    await requestGatewayCommand("DISCONNECT");
    // Session remains until worker executes disconnectAndWipeSession (close first, then wipe!)
    assert.equal(sockDisc.logoutCalled, false);
    await engine1.syncTick();
    assert.equal(sockDisc.logoutCalled, true, "Worker must logout active socket before wiping files");
    assert.equal(sockDisc.ended, true);
    assert.equal(await hasStoredEncryptedSession(testSessionDir), false);
    console.log("PASS [11/14]: Admin DISCONNECT closes active socket first then wipes session");

    // 12. loggedOut (401) cancels pending OTPs & wipes session files
    await requestGatewayCommand("CONNECT");
    await engine1.syncTick();
    const sockLogOut = sockets1[sockets1.length - 1];
    sockLogOut.user = { id: "6281234567890:22@s.whatsapp.net", name: "EverAfter" };
    await sockLogOut.emitConnection({ connection: "open" });
    await sockLogOut.emitCredsUpdate();

    const pendingBeforeLogout = await enqueueBaileysMessage({
      toPhone: testUser.profile!.phone!,
      eventType: "OTP_ACCOUNT_VERIFY",
      textBody: "OTP 556677",
      isSensitive: true,
      expiresAt: new Date(Date.now() + 300_000),
      idempotencyKey: `logout-cancel-${suffix}`,
      userId: testUser.id,
    });
    assert.equal(pendingBeforeLogout.status, "QUEUED");

    await sockLogOut.emitConnection({
      connection: "close",
      lastDisconnect: { error: { output: { statusCode: 401 }, message: "Logged out" } },
    });
    const afterLogoutOtp = await prisma.whatsAppOutboundQueue.findUniqueOrThrow({
      where: { id: pendingBeforeLogout.queueId! },
    });
    assert.equal(afterLogoutOtp.status, "CANCELLED");
    assert.equal(afterLogoutOtp.encryptedPayload, "[CLEARED]");
    assert.equal(await hasStoredEncryptedSession(testSessionDir), false);
    console.log("PASS [12/14]: loggedOut cancels pending OTPs & wipes session cleanly");

    // 8b. PM2 shutdown awaits pending encrypted creds writes before releasing lock
    await requestGatewayCommand("CONNECT");
    await engine1.syncTick();
    const sockShutdown = sockets1[sockets1.length - 1];
    sockShutdown.user = { id: "6281234567890:23@s.whatsapp.net", name: "EverAfter" };
    await sockShutdown.emitConnection({ connection: "open" });
    let credsSaveDone = false;
    const inFlightCreds = Promise.resolve(sockShutdown.emitCredsUpdate()).then(() => {
      credsSaveDone = true;
    });
    await engine1.stop();
    await inFlightCreds;
    assert.equal(credsSaveDone, true, "Shutdown must complete pending session writes");
    assert.equal(engine1.hasSingletonLock(), false, "Shutdown must release singleton lock");

    console.log("\nALL 14 BAILEYS REMEDIATION TESTS PASSED!");
  } finally {
    if (engine2) await engine2.stop().catch(() => {});
    if (engine1) await engine1.stop().catch(() => {});

    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = masterHexKey;
    await clearEncryptedAuthState(testSessionDir);
    await fs.unlink(testLockFile).catch(() => {});

    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = prevEnv.TRIPAY_CONFIG_ENCRYPTION_KEY;
    process.env.PLATFORM_ENCRYPTION_KEY = prevEnv.PLATFORM_ENCRYPTION_KEY;
    process.env.SESSION_SECRET = prevEnv.SESSION_SECRET;

    await prisma.whatsAppOutboundQueue.deleteMany({
      where: { userId: testUser.id },
    });
    await prisma.messageDeliveryLog.deleteMany({
      where: {
        OR: [{ userId: testUser.id }, { provider: "BAILEYS_QR" }],
      },
    });
    await prisma.user.deleteMany({ where: { id: testUser.id } });

    if (existingGateway) {
      await prisma.whatsAppGatewaySession.upsert({
        where: { id: PLATFORM_GATEWAY_ID },
        update: {
          provider: existingGateway.provider,
          status: existingGateway.status,
          desiredState: existingGateway.desiredState,
          encryptedQr: existingGateway.encryptedQr,
          qrExpiresAt: existingGateway.qrExpiresAt,
          connectedPhone: existingGateway.connectedPhone,
          connectedName: existingGateway.connectedName,
          leaseOwner: null,
          leaseExpiresAt: null,
          reconnectAttempts: 0,
        },
        create: {
          ...existingGateway,
          leaseOwner: null,
          leaseExpiresAt: null,
        },
      });
    } else {
      await prisma.whatsAppGatewaySession.deleteMany({
        where: { id: PLATFORM_GATEWAY_ID },
      });
    }

    const snapshotMap = new Map(existingSnapshot.map((r) => [r.key, r]));
    for (const key of TEST_KEYS) {
      const snap = snapshotMap.get(key);
      if (snap) {
        await prisma.platformSetting.update({
          where: { key },
          data: {
            value: snap.value,
            encryptedValue: snap.encryptedValue,
            maskedPreview: snap.maskedPreview,
            updatedById: snap.updatedById,
          },
        });
      } else {
        const def = SETTING_DEFINITIONS.find((d) => d.key === key);
        await prisma.platformSetting.updateMany({
          where: { key },
          data: {
            value: def?.envFallback ? "" : (def?.defaultValue ?? ""),
            encryptedValue: null,
            maskedPreview: null,
          },
        });
      }
    }
    clearPlatformSettingsCache();
  }
}

runTests()
  .catch((err) => {
    console.error("PHASE 10 TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
