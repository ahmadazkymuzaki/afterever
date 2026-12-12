import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { hashPassword } from "../src/lib/auth";
import { sendPlatformEmail, setEmailTransportImpl, testEmailConnection } from "../src/lib/email/service";
import { dispatchPlatformNotification } from "../src/lib/notifications/dispatcher";
import { OtpError, requestOtpChallenge, verifyOtpChallenge } from "../src/lib/otp";
import {
  clearTripayChannelCache,
  createTripayClosedPayment,
  fetchTripayPaymentChannels,
  setTripayFetchImpl,
  testTripayConnection,
  TripayApiError,
} from "../src/lib/payments/tripay";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import {
  decryptSecret,
  encryptSecret,
  maskSecret,
  sanitizeErrorText,
  SecretCryptoError,
} from "../src/lib/settings/crypto";
import { SETTING_DEFINITIONS } from "../src/lib/settings/registry";
import {
  clearPlatformSettingsCache,
  ensureCentralizedSettingsSeeded,
  getAdminSettingsView,
  getPublicPlatformSettings,
  getSettingValue,
  updatePlatformSettings,
} from "../src/lib/settings/service";
import { setWhatsAppFetchImpl, testWhatsAppConnection } from "../src/lib/whatsapp-cloud";

const TEST_KEYS = [
  "platform_name",
  "app_url",
  "tripay_enabled",
  "tripay_mode",
  "tripay_api_key",
  "tripay_private_key",
  "tripay_merchant_code",
  "whatsapp_enabled",
  "whatsapp_provider",
  "whatsapp_access_token",
  "whatsapp_phone_number_id",
  "whatsapp_otp_use_template_api",
  "otp_cooldown_seconds",
  "otp_max_attempts",
  "email_enabled",
  "email_provider",
  "smtp_host",
  "smtp_port",
  "smtp_username",
  "smtp_password",
  "smtp_encryption",
  "email_sender_email",
  "notif_otp_email",
  "notif_otp_whatsapp",
  "notif_payment_success_email",
  "notif_payment_success_whatsapp",
];

async function runTests() {
  await ensureSqlitePragmas();
  await ensureCentralizedSettingsSeeded();

  const suffix = crypto.randomBytes(4).toString("hex");
  const prevEnv = {
    TRIPAY_CONFIG_ENCRYPTION_KEY: process.env.TRIPAY_CONFIG_ENCRYPTION_KEY,
    TRIPAY_MODE: process.env.TRIPAY_MODE,
    TRIPAY_API_KEY: process.env.TRIPAY_API_KEY,
    SMTP_HOST: process.env.SMTP_HOST,
  };

  // Snapshot existing PlatformSetting rows so we restore cleanly in finally
  const existingSnapshot = await prisma.platformSetting.findMany({
    where: { key: { in: TEST_KEYS } },
  });

  const passwordHash = await hashPassword("Phase9Test123!");
  const testUser = await prisma.user.create({
    data: {
      email: `phase9-${suffix}@test.everafter.id`,
      name: "Phase9 Tester",
      passwordHash,
      profile: { create: { phone: `62812${Math.floor(10000000 + Math.random() * 89999999)}` } },
    },
    include: { profile: true },
  });

  try {
    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");

    // 1. AES-256-GCM Encryption, Tamper Detection, Masking & Sanitization
    const rawApiSecret = "DEV-SuperSecretApiKey-998877";
    const encrypted = encryptSecret(rawApiSecret);
    assert.ok(encrypted.startsWith("v1:"), "Ciphertext must use v1 prefix");
    assert.ok(!encrypted.includes(rawApiSecret), "Plaintext must not appear in ciphertext");
    assert.equal(decryptSecret(encrypted), rawApiSecret, "AES-256-GCM roundtrip must match");

    const tampered = encrypted.slice(0, -4) + "AAAA";
    assert.throws(
      () => decryptSecret(tampered),
      (err: unknown) => err instanceof SecretCryptoError
    );

    assert.equal(maskSecret(rawApiSecret), "••••••••8877");
    assert.equal(maskSecret("short"), "••••••••");

    const dirtyLog = `HTTP 401 Authorization: Bearer ${rawApiSecret} for https://user:my-pass-123@smtp.local`;
    const cleanLog = sanitizeErrorText(dirtyLog, [rawApiSecret, "my-pass-123"]);
    assert.ok(!cleanLog.includes(rawApiSecret), "Sanitizer must strip API secret");
    assert.ok(!cleanLog.includes("my-pass-123"), "Sanitizer must strip password");
    console.log("PASS: AES-256-GCM encryption, tamper rejection, masking & sanitization verified");

    // 2. DB > ENV > Default precedence & Secret preservation / zero leak
    process.env.TRIPAY_MODE = "sandbox";
    process.env.TRIPAY_API_KEY = "ENV-Fallback-Key-1111";
    clearPlatformSettingsCache();

    // Clear DB tripay_mode & tripay_api_key to verify ENV fallback
    await updatePlatformSettings(
      [
        { key: "tripay_mode", value: "" },
        { key: "tripay_api_key", clearSecret: true },
      ],
      testUser.id
    );
    assert.equal(await getSettingValue("tripay_mode"), "sandbox");
    assert.equal(await getSettingValue("tripay_api_key"), "ENV-Fallback-Key-1111");

    // Save explicit DB values & verify DB wins over ENV
    const dbTripayApiKey = "DEV-DatabaseSecretKey-4321";
    const dbTripayPrivKey = "PRIV-DatabasePrivateKey-9999";
    await updatePlatformSettings(
      [
        { key: "platform_name", value: "EverAfter Studio QA" },
        { key: "tripay_mode", value: "production" },
        { key: "tripay_api_key", value: dbTripayApiKey },
        { key: "tripay_private_key", value: dbTripayPrivKey },
        { key: "tripay_merchant_code", value: "T99999" },
      ],
      testUser.id
    );

    assert.equal(await getSettingValue("tripay_mode"), "production");
    assert.equal(await getSettingValue("tripay_api_key"), dbTripayApiKey);

    // Passing empty string on secret preserves previous encrypted secret!
    const preserveRes = await updatePlatformSettings(
      [{ key: "tripay_api_key", value: "" }],
      testUser.id
    );
    assert.ok(preserveRes.preservedSecretKeys.includes("tripay_api_key"));
    assert.equal(
      await getSettingValue("tripay_api_key"),
      dbTripayApiKey,
      "Blank secret input must preserve prior secret"
    );

    // Verify Admin view never exposes plaintext or encryptedValue
    const adminView = await getAdminSettingsView();
    const apiKeyItem = adminView.settings.find((s) => s.key === "tripay_api_key");
    assert.ok(apiKeyItem);
    assert.equal(apiKeyItem.value, "");
    assert.equal(apiKeyItem.maskedPreview, "••••••••4321");
    assert.equal(apiKeyItem.hasValue, true);
    assert.equal(apiKeyItem.source, "DATABASE");
    const serializedView = JSON.stringify(adminView);
    assert.ok(!serializedView.includes(dbTripayApiKey), "Admin view must never leak secret");
    assert.ok(!serializedView.includes(dbTripayPrivKey), "Admin view must never leak secret");

    // Verify public settings never leak secrets or internal keys
    const pubSettings = await getPublicPlatformSettings();
    assert.equal(pubSettings.platformName, "EverAfter Studio QA");
    assert.equal("tripay_api_key" in (pubSettings as unknown as Record<string, unknown>), false);
    console.log("PASS: Precedence (DB > ENV > Default), secret preservation & zero-leak masking verified");

    // 3. TriPay Connection Test & Toggle Enforcement from DB
    setTripayFetchImpl(async (input, init) => {
      const url = String(input);
      assert.ok(
        url.startsWith("https://tripay.co.id/api/"),
        `Expected production URL from DB mode, got ${url}`
      );
      const auth = new Headers(init?.headers).get("authorization");
      assert.equal(auth, `Bearer ${dbTripayApiKey}`, "TriPay request must use decrypted DB API key");
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              code: "QRIS",
              name: "QRIS",
              group: "E-Wallet",
              type: "direct",
              fee_merchant: { flat: 750, percent: 0.7 },
              fee_customer: { flat: 0, percent: 0 },
              total_fee: { flat: 750, percent: 0.7 },
              minimum_amount: 1000,
              maximum_amount: 10000000,
              active: true,
            },
          ],
        }),
        { status: 200 }
      );
    });

    const tripayConn = await testTripayConnection();
    assert.equal(tripayConn.ok, true);
    assert.equal(tripayConn.channelCount, 1);

    await updatePlatformSettings([{ key: "tripay_enabled", value: "false" }], testUser.id);
    clearTripayChannelCache();
    const disabledCh = await fetchTripayPaymentChannels({ forceRefresh: true });
    assert.equal(disabledCh.configured, false);
    assert.equal(disabledCh.channels.length, 0);
    await assert.rejects(
      () =>
        createTripayClosedPayment({
          channelCode: "QRIS",
          merchantRef: "TEST-DISABLED",
          amountIdr: 99000,
          planSku: "PREMIUM_MONTHLY",
          planName: "Premium",
          customerName: "Tester",
          customerEmail: "t@everafter.id",
        }),
      (e: unknown) => e instanceof TripayApiError && e.status === 503
    );
    await updatePlatformSettings([{ key: "tripay_enabled", value: "true" }], testUser.id);
    console.log("PASS: TriPay reads decrypted DB credentials & honors tripay_enabled toggle");

    // 4. WhatsApp Cloud API Connection Test & Sanitized Error Logs
    const waSecretToken = "EAAG-LiveSecretWhatsAppToken-XYZ123";
    await updatePlatformSettings(
      [
        { key: "whatsapp_enabled", value: "true" },
        { key: "whatsapp_provider", value: "META_CLOUD_API" },
        { key: "whatsapp_access_token", value: waSecretToken },
        { key: "whatsapp_phone_number_id", value: "1099887766" },
        { key: "whatsapp_otp_use_template_api", value: "false" },
      ],
      testUser.id
    );

    setWhatsAppFetchImpl(async (input, init) => {
      const url = String(input);
      const auth = new Headers(init?.headers).get("authorization");
      assert.equal(auth, `Bearer ${waSecretToken}`);
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            id: "1099887766",
            display_phone_number: "+62 812-3456-7890",
            verified_name: "EverAfter Official",
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ messages: [{ id: `wamid.${suffix}` }] }),
        { status: 200 }
      );
    });

    const waConn = await testWhatsAppConnection();
    assert.equal(waConn.ok, true);
    assert.equal(waConn.verifiedName, "EverAfter Official");

    // Simulate Graph API error leaking token -> must be redacted in DeliveryLog!
    setWhatsAppFetchImpl(async () => {
      return new Response(
        JSON.stringify({
          error: { message: `Invalid token ${waSecretToken} for graph call` },
        }),
        { status: 401 }
      );
    });
    const failedWaConn = await testWhatsAppConnection();
    assert.equal(failedWaConn.ok, false);
    assert.ok(
      !failedWaConn.message.includes(waSecretToken),
      "WhatsApp error message must never leak token"
    );
    const latestWaErrLog = await prisma.messageDeliveryLog.findFirst({
      where: { channel: "WHATSAPP", status: "DISCONNECTED" },
      orderBy: { createdAt: "desc" },
    });
    assert.ok(latestWaErrLog?.errorMessage?.includes("[REDACTED]"));
    assert.ok(!latestWaErrLog?.errorMessage?.includes(waSecretToken));
    console.log("PASS: WhatsApp Cloud API connection test & sanitized error logging verified");

    // 5. Email / SMTP Connection Test & Branded Template Send
    const smtpPassSecret = "smtp-super-secret-pass-777";
    await updatePlatformSettings(
      [
        { key: "email_enabled", value: "true" },
        { key: "email_provider", value: "SMTP" },
        { key: "smtp_host", value: "smtp.example.test" },
        { key: "smtp_port", value: "587" },
        { key: "smtp_username", value: "noreply@everafter.id" },
        { key: "smtp_password", value: smtpPassSecret },
        { key: "smtp_encryption", value: "STARTTLS" },
        { key: "email_sender_email", value: "no-reply@everafter.id" },
      ],
      testUser.id
    );

    const capturedEmails: Array<{ to: string; subject: string; html: string; text: string }> = [];
    setEmailTransportImpl({
      verify: async (cfg) => {
        assert.equal(cfg.password, smtpPassSecret);
      },
      send: async (msg) => {
        capturedEmails.push({
          to: msg.to,
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
        });
        return { messageId: `<msg-${suffix}@everafter.id>` };
      },
    });

    const emailConn = await testEmailConnection();
    assert.equal(emailConn.ok, true);

    const testEmailRes = await sendPlatformEmail({
      to: testUser.email,
      event: "TEST_EMAIL",
      recipientName: testUser.name,
    });
    assert.equal(testEmailRes.ok, true);
    assert.ok(capturedEmails[0]?.html.includes("EverAfter Studio QA"));

    // Verify SMTP password never leaks if verify throws it
    setEmailTransportImpl({
      verify: async () => {
        throw new Error(`AUTH FAILED with pass ${smtpPassSecret}`);
      },
      send: async () => ({ messageId: "x" }),
    });
    const failedEmailConn = await testEmailConnection();
    assert.equal(failedEmailConn.ok, false);
    assert.ok(!failedEmailConn.message.includes(smtpPassSecret));
    console.log("PASS: Email SMTP connection, branded template & password redaction verified");

    // 6. Real OTP End-to-End Flow (Email + WhatsApp, Hash-only storage, Cooldown, Max Attempts, Verification)
    setEmailTransportImpl({
      verify: async () => {},
      send: async (msg) => {
        capturedEmails.push({ to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
        return { messageId: `<otp-${suffix}@everafter.id>` };
      },
    });
    const sentWaMessages: string[] = [];
    setWhatsAppFetchImpl(async (_url, init) => {
      const bodyStr = String(init?.body ?? "");
      sentWaMessages.push(bodyStr);
      return new Response(
        JSON.stringify({ messages: [{ id: `wamid.otp.${suffix}` }] }),
        { status: 200 }
      );
    });

    await updatePlatformSettings(
      [
        { key: "otp_cooldown_seconds", value: "30" },
        { key: "otp_max_attempts", value: "2" },
        { key: "notif_otp_email", value: "true" },
        { key: "notif_otp_whatsapp", value: "true" },
      ],
      testUser.id
    );

    const waOtpReq = await requestOtpChallenge({
      userId: testUser.id,
      recipientName: testUser.name,
      channel: "WHATSAPP",
      purpose: "PHONE_VERIFY",
      target: testUser.profile!.phone!,
      ipAddress: "127.0.0.10",
    });
    const lastWaBody = sentWaMessages[sentWaMessages.length - 1] ?? "";
    const waCodeMatch = lastWaBody.match(/\b(\d{6})\b/);
    assert.ok(waCodeMatch?.[1], "6-digit OTP code must be sent via WhatsApp");
    const waCode = waCodeMatch[1];

    // DB must NEVER store raw OTP code
    const challengeRow = await prisma.otpChallenge.findUniqueOrThrow({
      where: { id: waOtpReq.challengeId },
    });
    assert.ok(!challengeRow.codeHash.includes(waCode), "OtpChallenge must hash OTP code");

    // Cooldown must reject immediate second request with 429
    await assert.rejects(
      () =>
        requestOtpChallenge({
          userId: testUser.id,
          channel: "WHATSAPP",
          purpose: "PHONE_VERIFY",
          target: testUser.profile!.phone!,
          ipAddress: "127.0.0.10",
        }),
      (e: unknown) => e instanceof OtpError && e.status === 429
    );

    // Wrong OTP attempt 1 -> 400; Attempt 2 (max_attempts=2) -> 429 & exhausts challenge
    const wrongCode = waCode === "000000" ? "111111" : "000000";
    await assert.rejects(
      () =>
        verifyOtpChallenge({
          channel: "WHATSAPP",
          purpose: "PHONE_VERIFY",
          target: testUser.profile!.phone!,
          code: wrongCode,
        }),
      (e: unknown) => e instanceof OtpError && e.status === 400
    );
    await assert.rejects(
      () =>
        verifyOtpChallenge({
          channel: "WHATSAPP",
          purpose: "PHONE_VERIFY",
          target: testUser.profile!.phone!,
          code: wrongCode,
        }),
      (e: unknown) => e instanceof OtpError && e.status === 429
    );

    // Email OTP request & valid verification -> sets User.emailVerifiedAt
    await requestOtpChallenge({
      userId: testUser.id,
      recipientName: testUser.name,
      channel: "EMAIL",
      purpose: "ACCOUNT_VERIFY",
      target: testUser.email,
      ipAddress: "127.0.0.11",
    });
    const lastEmailText = capturedEmails[capturedEmails.length - 1]?.text ?? "";
    const emailCodeMatch = lastEmailText.match(/\b(\d{6})\b/);
    assert.ok(emailCodeMatch?.[1], "6-digit OTP code must be sent via Email");

    const verifyRes = await verifyOtpChallenge({
      channel: "EMAIL",
      purpose: "ACCOUNT_VERIFY",
      target: testUser.email,
      code: emailCodeMatch[1],
    });
    assert.equal(verifyRes.verified, true);
    const verifiedUser = await prisma.user.findUniqueOrThrow({ where: { id: testUser.id } });
    assert.ok(verifiedUser.emailVerifiedAt, "User.emailVerifiedAt must be set after OTP verification");
    console.log("PASS: Real OTP lifecycle (hashing, cooldown, attempt lockout & verification) verified");

    // 7. Notification Channel Matrix enforcement
    await updatePlatformSettings(
      [
        { key: "notif_payment_success_email", value: "true" },
        { key: "notif_payment_success_whatsapp", value: "false" },
      ],
      testUser.id
    );
    const notifRes1 = await dispatchPlatformNotification({
      event: "payment_success",
      email: testUser.email,
      phone: testUser.profile!.phone!,
      recipientName: testUser.name,
      userId: testUser.id,
      data: { orderId: `ORD-${suffix}`, planName: "Premium", amountFormatted: "Rp 99.000" },
    });
    assert.equal(notifRes1.email.attempted, true);
    assert.equal(notifRes1.email.sent, true);
    assert.equal(notifRes1.whatsapp.attempted, false);

    // Disable email provider -> notification skipped even when event toggle is ON
    await updatePlatformSettings([{ key: "email_enabled", value: "false" }], testUser.id);
    const notifRes2 = await dispatchPlatformNotification({
      event: "payment_success",
      email: testUser.email,
      recipientName: testUser.name,
      userId: testUser.id,
      data: { orderId: `ORD-${suffix}-2`, planName: "Premium", amountFormatted: "Rp 99.000" },
    });
    assert.equal(notifRes2.email.attempted, false);

    // Requesting Email OTP while email_enabled=false must fail cleanly with 503
    await assert.rejects(
      () =>
        requestOtpChallenge({
          channel: "EMAIL",
          purpose: "LOGIN_OTP",
          target: testUser.email,
        }),
      (e: unknown) => e instanceof OtpError && e.status === 503
    );
    console.log("PASS: Notification channel matrix & inactive channel guards verified");

    console.log("\nALL PHASE 9 CENTRALIZED SETTINGS TESTS PASSED!");
  } finally {
    setTripayFetchImpl(null);
    setWhatsAppFetchImpl(null);
    setEmailTransportImpl(null);

    process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = prevEnv.TRIPAY_CONFIG_ENCRYPTION_KEY;
    process.env.TRIPAY_MODE = prevEnv.TRIPAY_MODE;
    process.env.TRIPAY_API_KEY = prevEnv.TRIPAY_API_KEY;
    process.env.SMTP_HOST = prevEnv.SMTP_HOST;

    // Clean up test logs, challenges & user
    await prisma.messageDeliveryLog.deleteMany({
      where: {
        OR: [{ userId: testUser.id }, { recipient: testUser.email }],
      },
    });
    await prisma.user.deleteMany({ where: { id: testUser.id } });

    // Restore original settings rows cleanly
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
    console.error("PHASE 9 TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
