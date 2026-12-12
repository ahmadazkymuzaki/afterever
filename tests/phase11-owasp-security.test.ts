import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";
import {
  consumeAuthToken,
  createAuthToken,
  getSessionSecret,
  hashPassword,
} from "../src/lib/auth";
import { buildSafeCsv, escapeCsvCell } from "../src/lib/csv";
import { renderPlatformEmailTemplate } from "../src/lib/email/templates";
import { verifyOtpChallenge } from "../src/lib/otp";
import { createCheckoutPayment } from "../src/lib/payments/service";
import {
  checkRateLimit,
  clearAllRateLimits,
  getClientIp,
} from "../src/lib/rate-limit";
import { redactForLog } from "../src/lib/security-log";
import {
  deleteStoredFileByUrl,
  getStorageRoot,
  storageProvider,
  validateFileMagicBytes,
  validateUploadFile,
} from "../src/lib/storage";
import {
  consumeTotpStep,
  decryptMfaSecret,
  encryptMfaSecret,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCodeWithStep,
} from "../src/lib/totp";
import {
  assertSafeOutboundUrl,
  assertSafeSmtpHost,
  isPrivateOrReservedIp,
  isSafeClientUrl,
  validateOutboundUrl,
} from "../src/lib/url-safety";
import { sanitizeInternalRedirect } from "../src/lib/utils";

async function runPhase11SecurityTests() {
  await ensureSqlitePragmas();

  const suffix = Date.now();
  let userAId: string | null = null;
  let userBId: string | null = null;
  let wsAId: string | null = null;
  let wsBId: string | null = null;
  let storedAId: string | null = null;
  let otpId: string | null = null;

  try {
    // ------------------------------------------------------------------
    // 1. A01 — SSRF Protection & Outbound URL Validation
    // ------------------------------------------------------------------
    const blockedUrls = [
      "http://127.0.0.1:8080/admin",
      "https://169.254.169.254/latest/meta-data/",
      "https://10.0.0.5/internal",
      "https://172.16.0.10/secret",
      "https://192.168.1.1/router",
      "https://[::1]:3000/api",
      "https://localhost/webhook",
      "https://metadata.google.internal/computeMetadata/v1/",
      "file:///etc/passwd",
      "https://user:pass@api.example.com/hook",
      "http://api.example.com/unencrypted",
    ];
    for (const u of blockedUrls) {
      const res = validateOutboundUrl(u);
      assert.equal(res.ok, false, `Expected SSRF URL to be blocked: ${u}`);
    }
    assert.equal(
      validateOutboundUrl("https://api.resend.com").ok,
      true,
      "Expected valid public HTTPS API URL to be allowed"
    );
    assert.equal(isPrivateOrReservedIp("::ffff:127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("0:0:0:0:0:0:0:1"), true);
    assert.equal(isPrivateOrReservedIp("fe81::1"), true);
    assert.equal(isPrivateOrReservedIp("64:ff9b::127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("8.8.8.8"), false);
    await assert.rejects(
      () => assertSafeOutboundUrl("https://169.254.169.254/latest/meta-data/"),
      /privat|metadata/i
    );
    await assert.rejects(
      () => assertSafeSmtpHost("127.0.0.1", 587),
      /privat|metadata/i
    );
    await assert.rejects(
      () => assertSafeSmtpHost("localhost", 587),
      /internal|localhost/i
    );
    await assert.rejects(
      () => assertSafeSmtpHost("169.254.169.254", 587),
      /privat|metadata/i
    );
    assert.equal(sanitizeInternalRedirect("https://evil.com", "/app/dashboard"), "/app/dashboard");
    assert.equal(sanitizeInternalRedirect("//evil.com/phish", "/app/dashboard"), "/app/dashboard");
    assert.equal(sanitizeInternalRedirect("/\\evil.com", "/app/dashboard"), "/app/dashboard");
    assert.equal(sanitizeInternalRedirect("/app/guests\nX", "/app/dashboard"), "/app/dashboard");
    assert.equal(sanitizeInternalRedirect("/app/guests", "/app/dashboard"), "/app/guests");
    assert.equal(sanitizeInternalRedirect("/app/guests", "/admin", "/admin"), "/admin");
    assert.equal(sanitizeInternalRedirect("/admin/users", "/admin", "/admin"), "/admin/users");
    console.log("PASS [A01]: SSRF, SMTP host guard & open-redirect checks verified");

    // ------------------------------------------------------------------
    // 2. A05 — Client URL XSS Prevention & CSV Formula Neutralization
    // ------------------------------------------------------------------
    const dangerousClientUrls = [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(document.cookie)",
      "vbscript:msgbox(1)",
      "data:text/html,<script>alert(1)</script>",
      "//evil.example.com/phish",
      "https://evil.example.com/\nLocation: x",
    ];
    for (const u of dangerousClientUrls) {
      assert.equal(
        isSafeClientUrl(u),
        false,
        `Expected dangerous client URL to be rejected: ${u}`
      );
    }
    assert.equal(isSafeClientUrl("/api/files/abc123"), true);
    assert.equal(isSafeClientUrl("https://maps.google.com/?q=jakarta"), true);
    assert.equal(
      isSafeClientUrl("https://evil.example/wa", {
        allowRelative: false,
        allowedHosts: ["wa.me", "api.whatsapp.com"],
      }),
      false
    );
    assert.equal(
      isSafeClientUrl("https://wa.me/6281234567890", {
        allowRelative: false,
        allowedHosts: ["wa.me", "api.whatsapp.com"],
      }),
      true
    );

    assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
    assert.equal(escapeCsvCell("+SUM(A1:A2)"), `"'+SUM(A1:A2)"`);
    assert.equal(escapeCsvCell("-2+3"), `"'-2+3"`);
    assert.equal(escapeCsvCell("@SUM(1,1)"), `"'@SUM(1,1)"`);
    assert.equal(escapeCsvCell("\t=1+1"), `"'\t=1+1"`);
    assert.equal(escapeCsvCell("|calc"), `"'|calc"`);
    assert.equal(escapeCsvCell("\n=1+1"), `"'\n=1+1"`);
    const safeCsv = buildSafeCsv(["Nama", "Nominal"], [["=1+1", 50000]]);
    assert.equal(safeCsv, `"Nama","Nominal"\n"'=1+1","50000"`);
    console.log("PASS [A05]: Safe client URL & CSV formula neutralization verified");

    // ------------------------------------------------------------------
    // 3. A02 — Trusted Proxy IP Spoofing & Rate Limiting
    // ------------------------------------------------------------------
    clearAllRateLimits();
    const origTrustProxy = process.env.TRUST_PROXY;
    const origTrustCf = process.env.TRUST_CLOUDFLARE;
    try {
      delete process.env.TRUST_PROXY;
      delete process.env.TRUST_CLOUDFLARE;
      const spoofedHeaders = new Headers({
        "cf-connecting-ip": "9.9.9.9",
        "x-forwarded-for": "1.2.3.4, 8.8.4.4",
        "x-real-ip": "5.6.7.8",
      });
      assert.equal(
        getClientIp(spoofedHeaders),
        "direct",
        "Must ignore spoofable proxy headers when TRUST_PROXY is off"
      );

      process.env.TRUST_PROXY = "true";
      assert.equal(
        getClientIp(spoofedHeaders),
        "5.6.7.8",
        "Must honor trusted x-real-ip and ignore forged cf-connecting-ip when TRUST_CLOUDFLARE is off"
      );

      const xffOnly = new Headers({
        "cf-connecting-ip": "9.9.9.9",
        "x-forwarded-for": "1.2.3.4, 8.8.4.4",
      });
      assert.equal(
        getClientIp(xffOnly),
        "8.8.4.4",
        "Must select rightmost proxy-appended IP in X-Forwarded-For"
      );

      process.env.TRUST_CLOUDFLARE = "true";
      assert.equal(
        getClientIp(xffOnly),
        "9.9.9.9",
        "Must honor cf-connecting-ip only when TRUST_CLOUDFLARE=true"
      );
    } finally {
      if (origTrustProxy === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = origTrustProxy;
      if (origTrustCf === undefined) delete process.env.TRUST_CLOUDFLARE;
      else process.env.TRUST_CLOUDFLARE = origTrustCf;
    }

    assert.equal(checkRateLimit("phase11-rl-test", 2, 60_000).allowed, true);
    assert.equal(checkRateLimit("phase11-rl-test", 2, 60_000).allowed, true);
    assert.equal(checkRateLimit("phase11-rl-test", 2, 60_000).allowed, false);
    clearAllRateLimits();
    console.log("PASS [A02]: Trusted proxy & rate limiting verified");

    // ------------------------------------------------------------------
    // 4. A02 & A10 — Magic Bytes Validation & Physical File Lifecycle
    // ------------------------------------------------------------------
    assert.throws(
      () => validateFileMagicBytes(Buffer.from("<script>alert(1)</script>"), "image/jpeg"),
      /MIME/i
    );
    assert.throws(
      () => validateFileMagicBytes(Buffer.from("NOT_A_PDF_FILE"), "application/pdf"),
      /MIME/i
    );
    validateFileMagicBytes(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
      "image/png"
    );
    validateFileMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg");
    validateFileMagicBytes(Buffer.from("%PDF-1.7\n"), "application/pdf");

    // Per-module MIME allowlist enforcement
    assert.throws(
      () =>
        validateUploadFile({
          mimeType: "application/pdf",
          sizeBytes: 1024,
          module: "INVITATION",
        }),
      /tidak diizinkan/i
    );
    assert.throws(
      () =>
        validateUploadFile({
          mimeType: "application/pdf",
          sizeBytes: 1024,
          module: "PROFILE",
        }),
      /tidak diizinkan/i
    );
    assert.equal(
      validateUploadFile({
        mimeType: "application/pdf",
        sizeBytes: 1024,
        module: "DOCUMENT",
      }).ext,
      ".pdf"
    );
    assert.equal(
      validateUploadFile({
        mimeType: "image/png",
        sizeBytes: 1024,
        module: "INVITATION",
      }).ext,
      ".png"
    );

    const passHash = await hashPassword("Password123!");
    const [uA, uB] = await Promise.all([
      prisma.user.create({
        data: {
          email: `sec-a-${suffix}@example.com`,
          name: "Security Test A",
          passwordHash: passHash,
        },
      }),
      prisma.user.create({
        data: {
          email: `sec-b-${suffix}@example.com`,
          name: "Security Test B",
          passwordHash: passHash,
        },
      }),
    ]);
    userAId = uA.id;
    userBId = uB.id;

    const [wsA, wsB] = await Promise.all([
      prisma.weddingWorkspace.create({
        data: {
          name: "Sec WS A",
          slug: `sec-ws-a-${suffix}`,
          members: { create: { userId: uA.id, role: "OWNER" } },
        },
      }),
      prisma.weddingWorkspace.create({
        data: {
          name: "Sec WS B",
          slug: `sec-ws-b-${suffix}`,
          members: { create: { userId: uB.id, role: "OWNER" } },
        },
      }),
    ]);
    wsAId = wsA.id;
    wsBId = wsB.id;

    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const saved = await storageProvider.save({
      workspaceId: wsA.id,
      module: "GALLERY",
      isPublic: false,
      buffer: pngBuf,
      ext: ".png",
    });
    const storedA = await prisma.storedFile.create({
      data: {
        workspaceId: wsA.id,
        uploadedById: uA.id,
        module: "GALLERY",
        originalName: "sec-test.png",
        storageKey: saved.storageKey,
        mimeType: "image/png",
        sizeBytes: pngBuf.byteLength,
        isPublic: false,
      },
    });
    storedAId = storedA.id;

    const filePathOnDisk = path.resolve(getStorageRoot(), saved.storageKey);
    await fs.access(filePathOnDisk);

    // Tenant B must NOT be able to delete Tenant A's file
    const crossTenantDel = await deleteStoredFileByUrl(
      wsB.id,
      `/api/files/${storedA.id}`
    );
    assert.equal(crossTenantDel, false, "Cross-tenant file deletion must fail");
    await fs.access(filePathOnDisk);

    // Tenant A deletion removes both DB row and physical file
    const ownerDel = await deleteStoredFileByUrl(wsA.id, `/api/files/${storedA.id}`);
    assert.equal(ownerDel, true, "Owner file deletion must succeed");
    storedAId = null;
    assert.equal(
      await prisma.storedFile.findUnique({ where: { id: storedA.id } }),
      null
    );
    await assert.rejects(() => fs.access(filePathOnDisk));
    console.log("PASS [A02/A10]: Magic bytes, cross-tenant denial & physical file cleanup verified");

    // ------------------------------------------------------------------
    // 5. A04 — Production Secret Guard & Concurrent Token/OTP Single-Use
    // ------------------------------------------------------------------
    const envMutable = process.env as Record<string, string | undefined>;
    const origNodeEnv = envMutable.NODE_ENV;
    const origSessionSecret = envMutable.SESSION_SECRET;
    try {
      envMutable.NODE_ENV = "production";
      delete envMutable.SESSION_SECRET;
      assert.throws(() => getSessionSecret(), /SESSION_SECRET wajib/i);
      envMutable.SESSION_SECRET = "too-short";
      assert.throws(() => getSessionSecret(), /SESSION_SECRET wajib/i);
      envMutable.SESSION_SECRET = "replace-with-64-char-random-secret-key";
      assert.throws(() => getSessionSecret(), /placeholder/i);
    } finally {
      envMutable.NODE_ENV = origNodeEnv;
      if (origSessionSecret === undefined) delete envMutable.SESSION_SECRET;
      else envMutable.SESSION_SECRET = origSessionSecret;
    }

    // Encrypted Admin MFA secret & TOTP replay protection
    const origMasterKey = envMutable.TRIPAY_CONFIG_ENCRYPTION_KEY;
    try {
      envMutable.TRIPAY_CONFIG_ENCRYPTION_KEY = crypto
        .randomBytes(32)
        .toString("hex");
      const rawMfa = generateTotpSecret();
      const encMfa = encryptMfaSecret(rawMfa);
      assert.ok(encMfa.startsWith("v1:"), "MFA secret must be AES-256-GCM encrypted");
      assert.equal(decryptMfaSecret(encMfa), rawMfa);

      const nowMs = Date.now();
      const totpCode = generateTotpCode(rawMfa, nowMs);
      const stepRes = verifyTotpCodeWithStep(rawMfa, totpCode, 1, nowMs);
      assert.equal(stepRes.valid, true);
      assert.ok(stepRes.step !== null);
      const testAdminId = `sec-admin-${suffix}`;
      assert.equal(consumeTotpStep(testAdminId, stepRes.step!), true);
      assert.equal(
        consumeTotpStep(testAdminId, stepRes.step!),
        false,
        "Replaying same TOTP step must be blocked"
      );
    } finally {
      if (origMasterKey === undefined) delete envMutable.TRIPAY_CONFIG_ENCRYPTION_KEY;
      else envMutable.TRIPAY_CONFIG_ENCRYPTION_KEY = origMasterKey;
    }

    // OTP email subject must never embed plaintext 6-digit OTP code
    const otpEmail = renderPlatformEmailTemplate({
      event: "OTP",
      brand: {
        platformName: "EverAfter",
        platformLogoUrl: "",
        supportEmail: "support@everafter.id",
        appUrl: "https://everafter.id",
      },
      data: { code: "847291", ttlMinutes: 5 },
    });
    assert.equal(
      otpEmail.subject.includes("847291"),
      false,
      "OTP email subject must not include raw OTP code"
    );

    // Concurrent 100%-discount coupon maxRedemptions race check
    const raceCoupon = await prisma.coupon.create({
      data: {
        code: `RACE100-${suffix}`,
        description: "Test 100% single redemption",
        discountType: "PERCENT",
        discountValue: 100,
        maxRedemptions: 1,
        isActive: true,
      },
    });
    try {
      const raceResults = await Promise.allSettled([
        createCheckoutPayment({
          workspaceId: wsA.id,
          userId: uA.id,
          customerName: "User A",
          customerEmail: uA.email,
          planCode: "PREMIUM_MONTHLY",
          paymentChannelCode: "QRIS",
          couponCode: raceCoupon.code,
          idempotencyKey: `race-a-${suffix}`,
        }),
        createCheckoutPayment({
          workspaceId: wsB.id,
          userId: uB.id,
          customerName: "User B",
          customerEmail: uB.email,
          planCode: "PREMIUM_MONTHLY",
          paymentChannelCode: "QRIS",
          couponCode: raceCoupon.code,
          idempotencyKey: `race-b-${suffix}`,
        }),
      ]);
      const fulfilledCount = raceResults.filter((r) => r.status === "fulfilled").length;
      assert.equal(
        fulfilledCount,
        1,
        "Concurrent 100% coupon redemption with maxRedemptions=1 must allow exactly ONE winner"
      );
    } finally {
      await prisma.coupon.deleteMany({ where: { id: raceCoupon.id } }).catch(() => {});
    }

    const { rawToken } = await createAuthToken(uA.id, "PASSWORD_RESET", 15);
    const [c1, c2] = await Promise.all([
      consumeAuthToken(rawToken, "PASSWORD_RESET"),
      consumeAuthToken(rawToken, "PASSWORD_RESET"),
    ]);
    assert.equal(
      [c1, c2].filter(Boolean).length,
      1,
      "Concurrent consumeAuthToken must allow exactly ONE winner"
    );

    const cryptoMod = await import("crypto");
    const otpCode = "654321";
    const otpSalt = "sectestsalt12";
    const otpTarget = `sec-otp-${suffix}@example.com`;
    const otpHmac = cryptoMod.default
      .createHmac("sha256", getSessionSecret())
      .update(`${otpSalt}:EMAIL:ACCOUNT_VERIFY:${otpTarget}:${otpCode}`)
      .digest("hex");
    const otpRecord = await prisma.otpChallenge.create({
      data: {
        userId: uA.id,
        channel: "EMAIL",
        purpose: "ACCOUNT_VERIFY",
        target: otpTarget,
        codeHash: `${otpSalt}:${otpHmac}`,
        maxAttempts: 5,
        expiresAt: new Date(Date.now() + 300_000),
      },
    });
    otpId = otpRecord.id;

    const otpAttempts = await Promise.allSettled([
      verifyOtpChallenge({
        channel: "EMAIL",
        purpose: "ACCOUNT_VERIFY",
        target: otpTarget,
        code: otpCode,
      }),
      verifyOtpChallenge({
        channel: "EMAIL",
        purpose: "ACCOUNT_VERIFY",
        target: otpTarget,
        code: otpCode,
      }),
    ]);
    assert.equal(
      otpAttempts.filter((r) => r.status === "fulfilled").length,
      1,
      "Concurrent verifyOtpChallenge must allow exactly ONE winner"
    );
    console.log("PASS [A04]: Production SESSION_SECRET guard & concurrent token/OTP locks verified");

    // ------------------------------------------------------------------
    // 6. A09 — Structured Security Log Redaction
    // ------------------------------------------------------------------
    const redacted = redactForLog({
      password: "SuperSecretPassword!",
      apiKey: "sk-live-secret-1234",
      mfaSecret: "JBSWY3DPEHPK3PXP",
      otp: "123456",
      email: "user@example.com",
      safeField: "ok",
    }) as Record<string, unknown>;
    assert.equal(redacted.password, "[REDACTED]");
    assert.equal(redacted.apiKey, "[REDACTED]");
    assert.equal(redacted.mfaSecret, "[REDACTED]");
    assert.equal(redacted.otp, "[REDACTED]");
    assert.notEqual(redacted.email, "user@example.com");
    assert.equal(redacted.safeField, "ok");
    console.log("PASS [A09]: Log redaction verified");

    console.log("\nALL PHASE 11 OWASP SECURITY TESTS PASSED!");
  } finally {
    if (otpId) {
      await prisma.otpChallenge.deleteMany({ where: { id: otpId } }).catch(() => {});
    }
    if (storedAId) {
      await prisma.storedFile.deleteMany({ where: { id: storedAId } }).catch(() => {});
    }
    if (wsAId || wsBId) {
      await prisma.weddingWorkspace
        .deleteMany({ where: { id: { in: [wsAId, wsBId].filter(Boolean) as string[] } } })
        .catch(() => {});
    }
    if (userAId || userBId) {
      await prisma.user
        .deleteMany({ where: { id: { in: [userAId, userBId].filter(Boolean) as string[] } } })
        .catch(() => {});
    }
    clearAllRateLimits();
    await prisma.$disconnect();
  }
}

runPhase11SecurityTests().catch((err) => {
  console.error("PHASE 11 OWASP SECURITY TEST FAILED:", err);
  process.exit(1);
});
