import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn, execSync } from "node:child_process";
import path from "node:path";
import { hashPassword } from "../src/lib/auth";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";

const PORT = 3105;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForServer(url: string, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

async function runE2E() {
  await ensureSqlitePragmas();

  const nextBin = path.resolve(
    process.cwd(),
    "node_modules",
    "next",
    "dist",
    "bin",
    "next"
  );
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

  let createdRsvpId: string | null = null;
  let tempAdminUserId: string | null = null;
  let foreignWorkspaceId: string | null = null;
  let sessionCookie = "";

  try {
    await waitForServer(`${BASE_URL}/`);

    // 1. Public marketing & invitation pages
    for (const route of [
      "/",
      "/features",
      "/about",
      "/faq",
      "/login",
      "/register",
      "/i/ahmad-nadia",
      "/i/ahmad-nadia/rsvp",
    ]) {
      const res = await fetch(`${BASE_URL}${route}`);
      assert.equal(res.status, 200, `Public route ${route} should return 200`);
    }
    console.log("PASS: All public marketing & invitation routes returned 200");

    // 2. Public invitation must NOT expose private workspace data
    const invHtml = await (await fetch(`${BASE_URL}/i/ahmad-nadia`)).text();
    assert.ok(invHtml.includes("Ahmad Fauzi"), "Public invitation shows couple name");
    assert.equal(invHtml.includes("passwordHash"), false, "Must not leak passwordHash");
    assert.equal(invHtml.includes("SIMKAH"), false, "Must not leak private KUA docs");
    assert.equal(invHtml.includes("180000000"), false, "Must not leak private budget");
    console.log("PASS: Public invitation HTML leaks no private workspace data");

    // 3. Unauthenticated guards
    const unauthApi = await fetch(`${BASE_URL}/api/budget`);
    assert.equal(unauthApi.status, 401, "Unauthenticated API must return 401");

    const unauthPage = await fetch(`${BASE_URL}/app/dashboard`, {
      redirect: "manual",
    });
    assert.equal(unauthPage.status, 307, "Unauthenticated /app/dashboard redirects");
    assert.ok(
      unauthPage.headers.get("location")?.includes("/login"),
      "Redirect location must point to /login"
    );
    console.log("PASS: Auth guards (401 API & 307 -> /login) verified");

    // 4. Real Login via POST /api/auth/login
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "ahmad@everafter.id",
        password: "Password123!",
      }),
    });
    assert.equal(loginRes.status, 200, "Demo login must succeed");
    const setCookieHeader = loginRes.headers.get("set-cookie") ?? "";
    const match = setCookieHeader.match(/everafter_session=([^;]+)/);
    assert.ok(match?.[1], "everafter_session cookie must be issued");
    sessionCookie = `everafter_session=${match[1]}`;
    console.log("PASS: Real login issued HTTP-only session cookie");

    // 5. Authenticated pages & APIs across all modules
    const authHeaders = { Cookie: sessionCookie };
    for (const endpoint of [
      "/app/dashboard",
      "/app/checklist",
      "/app/budget",
      "/app/savings",
      "/app/mahar",
      "/app/seserahan",
      "/app/vendors",
      "/app/guests",
      "/app/invitations",
      "/app/checkin",
      "/app/seating",
      "/app/documents",
      "/app/outfits",
      "/app/rings",
      "/app/moodboard",
      "/app/rundown",
      "/app/gallery",
      "/app/notes",
      "/app/notifications",
      "/app/after-wedding",
      "/app/billing",
      "/app/billing/plans",
      "/app/billing/history",
      "/app/settings",
      "/api/budget",
      "/api/tasks",
      "/api/vendors",
      "/api/guests",
      "/api/mahar",
      "/api/seserahan",
      "/api/invitations",
      "/api/seating/tables",
      "/api/documents",
      "/api/rundown",
      "/api/notifications",
      "/api/billing/channels",
      "/api/billing/subscription",
    ]) {
      const res = await fetch(`${BASE_URL}${endpoint}`, { headers: authHeaders });
      assert.equal(
        res.status,
        200,
        `Authenticated endpoint ${endpoint} expected 200, got ${res.status}`
      );
    }
    console.log("PASS: All 32 authenticated pages & API endpoints returned 200");

    // 6. Public RSVP submission
    const rsvpRes = await fetch(
      `${BASE_URL}/api/public/invitations/ahmad-nadia/rsvp`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName: "E2E Test Tamu",
          status: "ATTENDING",
          attendingCount: 2,
          message: "Selamat menempuh hidup baru (E2E test)",
        }),
      }
    );
    assert.equal(rsvpRes.status, 201, "Public RSVP submission should return 201");
    const rsvpData = await rsvpRes.json();
    createdRsvpId = rsvpData.rsvp?.id ?? null;
    assert.ok(createdRsvpId, "Created RSVP must have an ID");
    console.log("PASS: Public RSVP endpoint persisted response");

    // 7. Partner Sync Guard, Billing Rate Limits & Logout invalidates session
    const partnerLogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "nadia@everafter.id",
        password: "Password123!",
      }),
    });
    assert.equal(partnerLogin.status, 200);
    const partnerCookie = (partnerLogin.headers.get("set-cookie") ?? "").match(
      /everafter_session=([^;]+)/
    )?.[1];
    assert.ok(partnerCookie);

    const partnerSyncRes = await fetch(`${BASE_URL}/api/billing/payments/dummy/sync`, {
      method: "POST",
      headers: { Cookie: `everafter_session=${partnerCookie}` },
    });
    assert.equal(partnerSyncRes.status, 403, "PARTNER must be blocked from /sync (OWNER only)");

    // Trigger rate limit on coupons/validate (>15), checkout (>10), and sync (>10)
    let couponHit429 = false;
    for (let i = 0; i < 18; i++) {
      const r = await fetch(`${BASE_URL}/api/billing/coupons/validate`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ code: "INVALID", planCode: "PREMIUM_MONTHLY" }),
      });
      if (r.status === 429) {
        couponHit429 = true;
        break;
      }
    }
    assert.equal(couponHit429, true, "Coupon validate must enforce 429 rate limit");

    let checkoutHit429 = false;
    for (let i = 0; i < 12; i++) {
      const r = await fetch(`${BASE_URL}/api/billing/checkout`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ planCode: "PREMIUM_MONTHLY", paymentMethod: "QRIS" }),
      });
      if (r.status === 429) {
        checkoutHit429 = true;
        break;
      }
    }
    assert.equal(checkoutHit429, true, "Checkout must enforce 429 rate limit");

    let syncHit429 = false;
    for (let i = 0; i < 12; i++) {
      const r = await fetch(`${BASE_URL}/api/billing/payments/nonexistent/sync`, {
        method: "POST",
        headers: authHeaders,
      });
      if (r.status === 429) {
        syncHit429 = true;
        break;
      }
    }
    assert.equal(syncHit429, true, "Payment sync must enforce 429 rate limit");
    console.log("PASS: PARTNER sync guard (403) & billing rate limits (429) verified");

    // 7b. Authenticated OWASP upload magic-bytes, safe file serving, deletion & FK IDOR
    const badForm = new FormData();
    badForm.set("module", "GALLERY");
    badForm.set(
      "file",
      new File([Buffer.from("<script>alert(1)</script>")], "evil.jpg", {
        type: "image/jpeg",
      })
    );
    const badUploadRes = await fetch(`${BASE_URL}/api/files/upload`, {
      method: "POST",
      headers: authHeaders,
      body: badForm,
    });
    assert.equal(badUploadRes.status, 400, "HTML disguised as JPEG must be rejected (400)");

    const goodPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const goodForm = new FormData();
    goodForm.set("module", "GALLERY");
    goodForm.set("file", new File([goodPng], "e2e-valid.png", { type: "image/png" }));
    const goodUploadRes = await fetch(`${BASE_URL}/api/files/upload`, {
      method: "POST",
      headers: authHeaders,
      body: goodForm,
    });
    assert.equal(goodUploadRes.status, 201, "Valid PNG upload must return 201");
    const uploadedFile = (await goodUploadRes.json()) as { id: string; url: string };
    const cleanupUploadedId = uploadedFile.id;
    try {
      const getFileRes = await fetch(`${BASE_URL}/api/files/${uploadedFile.id}`, {
        headers: authHeaders,
      });
      assert.equal(getFileRes.status, 200);
      assert.equal(getFileRes.headers.get("x-content-type-options"), "nosniff");
      assert.ok(getFileRes.headers.get("content-security-policy")?.includes("sandbox"));
    } finally {
      const delFileRes = await fetch(`${BASE_URL}/api/files/${cleanupUploadedId}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      assert.equal(delFileRes.status, 200, "DELETE /api/files/:id must succeed");
    }

    const getAfterDelRes = await fetch(`${BASE_URL}/api/files/${uploadedFile.id}`, {
      headers: authHeaders,
    });
    assert.equal(getAfterDelRes.status, 404, "Deleted file must return 404");

    const foreignWs = await prisma.weddingWorkspace.create({
      data: {
        name: "Foreign E2E WS",
        slug: `foreign-e2e-${Date.now()}`,
      },
    });
    foreignWorkspaceId = foreignWs.id;
    const foreignGroup = await prisma.guestGroup.create({
      data: {
        workspaceId: foreignWs.id,
        name: "Foreign Group",
        side: "SHARED",
      },
    });
    const idorGuestRes = await fetch(`${BASE_URL}/api/guests`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Cross Tenant Probe",
        groupId: foreignGroup.id,
      }),
    });
    assert.equal(
      idorGuestRes.status,
      404,
      "Linking a foreign workspace guestGroup must be blocked (404)"
    );
    console.log("PASS: Authenticated OWASP file validation, deletion & FK IDOR verified");

    // 8. Logout invalidates session
    const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: authHeaders,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await fetch(`${BASE_URL}/api/budget`, {
      headers: authHeaders,
    });
    assert.equal(
      afterLogout.status,
      401,
      "Old session cookie must return 401 after logout"
    );
    console.log("PASS: Logout invalidated DB session");

    // 8. SaaS Super Admin Portal Isolation & E2E Flow
    const adminLoginPageRes = await fetch(`${BASE_URL}/admin/login`);
    assert.equal(adminLoginPageRes.status, 200, "/admin/login must return 200");

    const unauthAdminPage = await fetch(`${BASE_URL}/admin`, { redirect: "manual" });
    assert.equal(unauthAdminPage.status, 307, "Unauthenticated /admin must redirect");
    assert.ok(
      unauthAdminPage.headers.get("location")?.includes("/admin/login"),
      "Admin redirect must target /admin/login"
    );

    const customerEscalationRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "ahmad@everafter.id",
        password: "Password123!",
      }),
    });
    assert.equal(
      customerEscalationRes.status,
      403,
      "Customer account must be rejected with 403 at /api/admin/auth/login"
    );

    // Test non-MFA Super Admin flows using an isolated temp admin so admin@everafter.id's MFA state is preserved
    const tempSuffix = crypto.randomBytes(4).toString("hex");
    const tempAdminEmail = `e2e-admin-${tempSuffix}@test.everafter.id`;
    const tempAdminPass = "E2eAdminPass123!";
    const tempAdminHash = await hashPassword(tempAdminPass);
    const tempAdminUser = await prisma.user.create({
      data: {
        email: tempAdminEmail,
        name: "E2E Temp Admin",
        passwordHash: tempAdminHash,
        emailVerifiedAt: new Date(),
        platformAdmin: {
          create: { role: "SUPER_ADMIN", isActive: true, mfaEnabled: false },
        },
      },
    });
    tempAdminUserId = tempAdminUser.id;

    const adminLoginRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: tempAdminEmail,
        password: tempAdminPass,
      }),
    });
    assert.equal(adminLoginRes.status, 200, "Super Admin login must return 200");
    const adminCookieMatch = (adminLoginRes.headers.get("set-cookie") ?? "").match(
      /everafter_admin_session=([^;]+)/
    );
    assert.ok(adminCookieMatch?.[1], "everafter_admin_session cookie must be issued");
    const adminHeaders = { Cookie: `everafter_admin_session=${adminCookieMatch[1]}` };

    const pubCfgRes = await fetch(`${BASE_URL}/api/public/platform-config`);
    assert.equal(pubCfgRes.status, 200, "/api/public/platform-config must return 200");
    const pubCfg = (await pubCfgRes.json()) as Record<string, unknown>;
    assert.ok(pubCfg.platformName, "Public config must expose platformName");
    assert.equal("tripay_api_key" in pubCfg, false, "Public config must never leak secrets");

    for (const adminRoute of [
      "/admin",
      "/admin/users",
      "/admin/workspaces",
      "/admin/subscriptions",
      "/admin/payments",
      "/admin/plans",
      "/admin/settings",
      "/admin/audit-logs",
      "/api/admin/analytics",
      "/api/admin/settings",
      "/api/admin/whatsapp/gateway",
    ]) {
      const res = await fetch(`${BASE_URL}${adminRoute}`, { headers: adminHeaders });
      assert.equal(
        res.status,
        200,
        `Super Admin endpoint ${adminRoute} expected 200, got ${res.status}`
      );
    }

    // Verify /api/admin/settings masks secrets & blocks secret mutation without MFA (403)
    const adminSettingsRes = await fetch(`${BASE_URL}/api/admin/settings`, {
      headers: adminHeaders,
    });
    const adminSettingsJson = (await adminSettingsRes.json()) as {
      settings: Array<{ key: string; isSecret: boolean; value: string }>;
    };
    const secretItems = adminSettingsJson.settings.filter((s) => s.isSecret);
    assert.ok(secretItems.length >= 5, "Secret settings must be flagged isSecret=true");
    assert.ok(
      secretItems.every((s) => s.value === ""),
      "Admin API must never return plaintext secret values"
    );

    const secretWithoutMfaRes = await fetch(`${BASE_URL}/api/admin/settings`, {
      method: "PATCH",
      headers: { ...adminHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({
        settings: [{ key: "tripay_api_key", value: "DEV-ATTEMPT-NO-MFA" }],
      }),
    });
    assert.equal(
      secretWithoutMfaRes.status,
      403,
      "Updating secret setting without MFA must return 403"
    );

    // Verify WhatsApp Gateway auth & MFA guards
    const unauthGatewayRes = await fetch(`${BASE_URL}/api/admin/whatsapp/gateway`);
    assert.equal(
      unauthGatewayRes.status,
      401,
      "Unauthenticated /api/admin/whatsapp/gateway must return 401"
    );

    const customerGatewayRes = await fetch(`${BASE_URL}/api/admin/whatsapp/gateway`, {
      headers: authHeaders,
    });
    assert.equal(
      customerGatewayRes.status,
      401,
      "Customer session must not access /api/admin/whatsapp/gateway"
    );

    const gwGetRes = await fetch(`${BASE_URL}/api/admin/whatsapp/gateway`, {
      headers: adminHeaders,
    });
    const cacheCtrl = gwGetRes.headers.get("cache-control") ?? "";
    assert.ok(
      cacheCtrl.includes("no-store") && cacheCtrl.includes("private"),
      `QR endpoint must return Cache-Control: no-store, private (got ${cacheCtrl})`
    );
    const gwGetJson = (await gwGetRes.json()) as {
      mfaAuthorized: boolean;
      gateway: { qrDataUrl: string | null };
    };
    assert.equal(gwGetJson.mfaAuthorized, false);
    assert.equal(
      gwGetJson.gateway.qrDataUrl,
      null,
      "QR code must NOT be decrypted without MFA"
    );

    const gwConnectWithoutMfa = await fetch(
      `${BASE_URL}/api/admin/whatsapp/gateway`,
      {
        method: "POST",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CONNECT" }),
      }
    );
    assert.equal(
      gwConnectWithoutMfa.status,
      403,
      "POST /api/admin/whatsapp/gateway CONNECT without MFA must return 403"
    );

    // Verify GET QR endpoint enforces rate limit (429 after 60/min)
    let gwHit429 = false;
    for (let i = 0; i < 65; i++) {
      const r = await fetch(`${BASE_URL}/api/admin/whatsapp/gateway`, {
        headers: adminHeaders,
      });
      if (r.status === 429) {
        gwHit429 = true;
        break;
      }
    }
    assert.equal(
      gwHit429,
      true,
      "GET /api/admin/whatsapp/gateway must enforce 429 rate limit"
    );

    const adminLogout = await fetch(`${BASE_URL}/api/admin/auth/logout`, {
      method: "POST",
      headers: adminHeaders,
    });
    assert.equal(adminLogout.status, 200);
    const afterAdminLogout = await fetch(`${BASE_URL}/api/admin/analytics`, {
      headers: adminHeaders,
    });
    assert.equal(afterAdminLogout.status, 401);
    console.log("PASS: Super Admin portal isolation, RBAC & all /admin routes verified");

    // 10. OWASP Public Security HTTP Verification (Headers, CSRF, Health, Account Lockout)
    const homeHeadersRes = await fetch(`${BASE_URL}/`);
    assert.equal(homeHeadersRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(homeHeadersRes.headers.get("x-frame-options"), "DENY");
    assert.ok(
      homeHeadersRes.headers.get("content-security-policy")?.includes("default-src 'self'"),
      "Content-Security-Policy header must be present"
    );
    assert.ok(homeHeadersRes.headers.get("referrer-policy"), "Referrer-Policy header must be present");
    assert.ok(homeHeadersRes.headers.get("permissions-policy"), "Permissions-Policy header must be present");
    assert.ok(
      homeHeadersRes.headers.get("strict-transport-security"),
      "Strict-Transport-Security header must be present in production"
    );
    assert.equal(homeHeadersRes.headers.get("x-powered-by"), null, "X-Powered-By must be disabled");

    // CSRF origin & Sec-Fetch-Site checks
    const csrfOriginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({ email: "a@b.com", password: "x" }),
    });
    assert.equal(csrfOriginRes.status, 403, "Cross-origin POST must be rejected (403)");

    const csrfFetchSiteRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "cross-site",
      },
      body: JSON.stringify({ email: "a@b.com", password: "x" }),
    });
    assert.equal(csrfFetchSiteRes.status, 403, "Sec-Fetch-Site: cross-site must be rejected (403)");

    // Webhook must NOT be blocked by CSRF even with cross-site Origin (signature verified instead -> 401)
    const webhookRes = await fetch(`${BASE_URL}/api/webhooks/payments/tripay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Callback-Signature": "invalid-signature",
      },
      body: JSON.stringify({ merchant_ref: "INVALID", status: "PAID" }),
    });
    assert.notEqual(webhookRes.status, 403, "Webhook must bypass browser CSRF checks");
    assert.ok([401, 503].includes(webhookRes.status), "Webhook must still enforce signature verification");

    // Health endpoint
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    assert.equal(healthRes.status, 200, "GET /api/health must return 200");
    const healthJson = (await healthRes.json()) as {
      status: string;
      checks: { database: string; storage: string };
    };
    assert.equal(healthJson.status, "ok");
    assert.equal(healthJson.checks.database, "ok");
    assert.equal(healthJson.checks.storage, "ok");

    // Per-account failed login throttling on dummy account
    const dummyThrottleEmail = `throttle-probe-${Date.now()}@example.com`;
    let acctThrottled = false;
    for (let i = 0; i < 10; i++) {
      const r = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: dummyThrottleEmail,
          password: "WrongPassword123!",
        }),
      });
      if (r.status === 429) {
        acctThrottled = true;
        break;
      }
    }
    assert.equal(acctThrottled, true, "Per-account login throttling must return 429");

    // Production forgot-password must NEVER return devResetUrl
    const forgotProdRes = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: tempAdminEmail }),
    });
    assert.equal(forgotProdRes.status, 200);
    const forgotProdJson = (await forgotProdRes.json()) as Record<string, unknown>;
    assert.equal(
      "devResetUrl" in forgotProdJson,
      false,
      "Production forgot-password must never leak devResetUrl"
    );

    // Production login pages must NOT render demo passwords
    const loginHtml = await (await fetch(`${BASE_URL}/login`)).text();
    const adminLoginHtml = await (await fetch(`${BASE_URL}/admin/login`)).text();
    assert.equal(
      loginHtml.includes("Password123!"),
      false,
      "Production /login must hide demo password"
    );
    assert.equal(
      adminLoginHtml.includes("AdminEverAfter123!"),
      false,
      "Production /admin/login must hide demo admin password"
    );

    // Nonexistent workspace invite token lookup must return 404 without PII
    const badInviteLookup = await fetch(
      `${BASE_URL}/api/workspace/invite/nonexistent-token-probe`
    );
    assert.equal(badInviteLookup.status, 404);
    console.log("PASS: OWASP security HTTP assertions verified");

    console.log("\nALL E2E HTTP TESTS PASSED!");
  } finally {
    if (createdRsvpId) {
      await prisma.rsvpResponse
        .delete({ where: { id: createdRsvpId } })
        .catch(() => {});
      await prisma.notification
        .deleteMany({ where: { message: { contains: "E2E Test Tamu" } } })
        .catch(() => {});
    }
    if (tempAdminUserId) {
      await prisma.platformAuditLog
        .deleteMany({ where: { actorUserId: tempAdminUserId } })
        .catch(() => {});
      await prisma.user
        .deleteMany({ where: { id: tempAdminUserId } })
        .catch(() => {});
    }
    if (foreignWorkspaceId) {
      await prisma.weddingWorkspace
        .deleteMany({ where: { id: foreignWorkspaceId } })
        .catch(() => {});
    }
    await prisma.$disconnect();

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
  }
}

runE2E().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
