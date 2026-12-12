import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execSync, spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { hashPassword, hashToken } from "../src/lib/auth";
import {
  buildClearCookieOptions,
  buildSessionCookieOptions,
  getRequestOriginInfo,
  isPrivateOrLocalHost,
  shouldUseSecureCookies,
} from "../src/lib/cookie-security";
import { ensureSqlitePragmas, prisma } from "../src/lib/prisma";
import { encryptMfaSecret, generateTotpCode, generateTotpSecret } from "../src/lib/totp";
import { sanitizeInternalRedirect } from "../src/lib/utils";

const PORT = 3108;

function getCandidateLanIps(): string[] {
  const ifaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const list of Object.values(ifaces)) {
    for (const iface of list ?? []) {
      if (iface.family === "IPv4" && !iface.internal && !iface.address.startsWith("169.254.")) {
        ips.push(iface.address);
      }
    }
  }
  return Array.from(new Set(ips));
}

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

function extractCookieValue(setCookieHeader: string | null, name: string): string | null {
  if (!setCookieHeader) return null;
  const re = new RegExp(`${name}=([^;]+)`);
  return setCookieHeader.match(re)?.[1] ?? null;
}

async function runTests() {
  await ensureSqlitePragmas();
  console.log("Running Phase 13: Localhost, LAN IP & HTTPS Auth/Session/MFA tests...");

  // 1. Unit tests for cookie-security.ts
  assert.equal(isPrivateOrLocalHost("localhost:3000"), true);
  assert.equal(isPrivateOrLocalHost("127.0.0.1:3000"), true);
  assert.equal(isPrivateOrLocalHost("192.168.80.228:3000"), true);
  assert.equal(isPrivateOrLocalHost("10.0.0.15:3000"), true);
  assert.equal(isPrivateOrLocalHost("172.20.10.2:3000"), true);
  assert.equal(isPrivateOrLocalHost("everafter.id"), false);

  const prevEnvNode = process.env.NODE_ENV;
  const prevCookieSecure = process.env.COOKIE_SECURE;
  const prevTrustProxy = process.env.TRUST_PROXY;

  try {
    Object.assign(process.env, { NODE_ENV: "production" });
    delete process.env.COOKIE_SECURE;

    // Plain HTTP LAN IP in production build must NOT force Secure cookie
    const lanHeaders = new Headers({
      host: "192.168.80.228:3000",
      origin: "http://192.168.80.228:3000",
    });
    assert.equal(
      shouldUseSecureCookies(lanHeaders, "http://192.168.80.228:3000/api/auth/login"),
      false,
      "Plain HTTP LAN IP must set secure: false so browser keeps session cookie"
    );

    const lanOpts = buildSessionCookieOptions(
      new Date(Date.now() + 60_000),
      lanHeaders,
      "http://192.168.80.228:3000/api/auth/login"
    );
    assert.equal(lanOpts.httpOnly, true);
    assert.equal(lanOpts.sameSite, "lax");
    assert.equal(lanOpts.secure, false);
    assert.equal(lanOpts.path, "/");
    assert.equal("domain" in lanOpts, false, "Must not hardcode cookie Domain");

    const lanClearOpts = buildClearCookieOptions(
      lanHeaders,
      "http://192.168.80.228:3000/api/auth/logout"
    );
    assert.equal(lanClearOpts.secure, false);
    assert.equal(lanClearOpts.maxAge, 0);
    assert.equal(lanClearOpts.path, "/");

    // Public HTTPS reverse proxy MUST force Secure cookie
    process.env.TRUST_PROXY = "true";
    const httpsProxyHeaders = new Headers({
      host: "everafter.id",
      "x-forwarded-host": "everafter.id",
      "x-forwarded-proto": "https",
    });
    assert.equal(
      shouldUseSecureCookies(httpsProxyHeaders, "http://127.0.0.1:3000/api/auth/login"),
      true,
      "HTTPS behind reverse proxy must set secure: true"
    );
    assert.equal(
      getRequestOriginInfo(httpsProxyHeaders, "http://127.0.0.1:3000/login").origin,
      "https://everafter.id"
    );

    // Explicit COOKIE_SECURE=true override
    process.env.COOKIE_SECURE = "true";
    assert.equal(shouldUseSecureCookies(lanHeaders, "http://192.168.80.228:3000"), true);
    delete process.env.COOKIE_SECURE;

    // Redirect sanitization & self-loop protection
    assert.equal(
      sanitizeInternalRedirect("/app/dashboard", "/login", undefined, ["/login"]),
      "/app/dashboard"
    );
    assert.equal(
      sanitizeInternalRedirect("/login?next=/app", "/app/dashboard", undefined, ["/login"]),
      "/app/dashboard"
    );
    assert.equal(
      sanitizeInternalRedirect("https://evil.example/phish", "/app/dashboard"),
      "/app/dashboard"
    );
    assert.equal(
      sanitizeInternalRedirect("//evil.example", "/app/dashboard"),
      "/app/dashboard"
    );
    console.log("PASS [1/4]: Request-aware cookie security & redirect sanitization verified");
  } finally {
    Object.assign(process.env, { NODE_ENV: prevEnvNode ?? "development" });
    if (prevCookieSecure === undefined) delete process.env.COOKIE_SECURE;
    else process.env.COOKIE_SECURE = prevCookieSecure;
    if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrustProxy;
  }

  // Ensure shared ephemeral strong secrets for parent test process & spawned production child
  const sharedSessionSecret = crypto.randomBytes(32).toString("hex");
  const sharedMasterKey = crypto.randomBytes(32).toString("hex");
  process.env.SESSION_SECRET = sharedSessionSecret;
  process.env.TRIPAY_CONFIG_ENCRYPTION_KEY = sharedMasterKey;

  const nextBin = path.resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(PORT), "-H", "0.0.0.0"],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        NODE_ENV: "production",
        SESSION_SECRET: sharedSessionSecret,
        TRIPAY_CONFIG_ENCRYPTION_KEY: sharedMasterKey,
        TRUST_PROXY: "true",
      },
    }
  );

  let tempMfaAdminId: string | null = null;
  let expiredUserId: string | null = null;

  try {
    await waitForServer(`http://127.0.0.1:${PORT}/`);

    // Determine reachable LAN hosts (localhost + any reachable host IPv4)
    const testHosts: string[] = [`localhost:${PORT}`];
    for (const ip of getCandidateLanIps()) {
      try {
        const probe = await fetch(`http://${ip}:${PORT}/api/health`);
        if (probe.ok) {
          testHosts.push(`${ip}:${PORT}`);
          break; // 1 reachable LAN IPv4 is sufficient alongside localhost
        }
      } catch {
        // firewall or non-routable interface, skip
      }
    }
    console.log(`Testing live HTTP auth flows across hosts: ${testHosts.join(", ")}`);
    assert.ok(
      testHosts.some((h) => !h.startsWith("localhost")),
      "Host should have at least one reachable LAN IPv4 address for LAN verification"
    );

    // 2. Customer full flow on BOTH localhost and LAN IP
    for (const host of testHosts) {
      const origin = `http://${host}`;

      // Unauthenticated /app/dashboard redirects to same host /login?next=%2Fapp%2Fdashboard
      const unauthDash = await fetch(`${origin}/app/dashboard`, { redirect: "manual" });
      assert.equal(unauthDash.status, 307);
      const loc = unauthDash.headers.get("location") ?? "";
      assert.ok(loc.startsWith(`${origin}/login`), `Redirect on ${host} must stay on ${origin}, got ${loc}`);
      assert.ok(loc.includes("next=%2Fapp%2Fdashboard"));

      // Customer login (OWNER)
      const loginRes = await fetch(`${origin}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
        },
        body: JSON.stringify({
          email: "ahmad@everafter.id",
          password: "Password123!",
        }),
      });
      assert.equal(loginRes.status, 200, `Login on ${origin} failed`);
      const setCookie = loginRes.headers.get("set-cookie");
      assert.ok(setCookie, "Set-Cookie header must be present");
      assert.equal(
        /;\s*Secure\b/i.test(setCookie),
        false,
        `Plain HTTP login on ${origin} must NOT send Secure attribute on cookie`
      );
      const token = extractCookieValue(setCookie, "everafter_session");
      assert.ok(token, "everafter_session cookie value must be returned");

      const cookieHeader = { Cookie: `everafter_session=${token}` };

      // Session validation via /api/auth/me
      const meRes = await fetch(`${origin}/api/auth/me`, { headers: cookieHeader });
      assert.equal(meRes.status, 200);
      const meJson = (await meRes.json()) as { user?: { email: string } };
      assert.equal(meJson.user?.email, "ahmad@everafter.id");

      // Protected /app/dashboard & refresh & secondary page (NO redirect loop!)
      const dash1 = await fetch(`${origin}/app/dashboard`, {
        headers: cookieHeader,
        redirect: "manual",
      });
      assert.equal(dash1.status, 200, `Dashboard after login on ${origin} must return 200 (not 307)`);

      const dashRefresh = await fetch(`${origin}/app/dashboard`, {
        headers: cookieHeader,
        redirect: "manual",
      });
      assert.equal(dashRefresh.status, 200);

      const invPage = await fetch(`${origin}/app/invitations`, {
        headers: cookieHeader,
        redirect: "manual",
      });
      assert.equal(invPage.status, 200);

      // Logout clears cookie & destroys DB session
      const logoutRes = await fetch(`${origin}/api/auth/logout`, {
        method: "POST",
        headers: { ...cookieHeader, Origin: origin },
      });
      assert.equal(logoutRes.status, 200);
      const clearSetCookie = logoutRes.headers.get("set-cookie") ?? "";
      assert.ok(/everafter_session=;/.test(clearSetCookie) || /Max-Age=0/i.test(clearSetCookie));

      const afterLogout = await fetch(`${origin}/app/dashboard`, {
        headers: cookieHeader,
        redirect: "manual",
      });
      assert.equal(afterLogout.status, 307, "Old cookie must be rejected after logout");

      // Re-login succeeds cleanly
      const reloginRes = await fetch(`${origin}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({
          email: "ahmad@everafter.id",
          password: "Password123!",
        }),
      });
      assert.equal(reloginRes.status, 200);
      const reloginToken = extractCookieValue(reloginRes.headers.get("set-cookie"), "everafter_session");
      assert.ok(reloginToken && reloginToken !== token);
      await fetch(`${origin}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: `everafter_session=${reloginToken}`, Origin: origin },
      });
    }
    console.log("PASS [2/4]: Customer login, cookie persistence, dashboard refresh & logout verified on localhost & LAN IP");

    // 3. Super Admin + Real TOTP MFA flow on BOTH localhost and LAN IP
    const plainMfaSecret = generateTotpSecret();
    const encryptedMfaSecret = encryptMfaSecret(plainMfaSecret);
    const adminPass = "LanMfaAdminPass123!";
    const tempAdminEmail = `lan-mfa-admin-${Date.now()}@test.everafter.id`;
    const tempAdminUser = await prisma.user.create({
      data: {
        email: tempAdminEmail,
        name: "LAN MFA Admin",
        passwordHash: await hashPassword(adminPass),
        emailVerifiedAt: new Date(),
        platformAdmin: {
          create: {
            role: "SUPER_ADMIN",
            isActive: true,
            mfaEnabled: true,
            mfaSecret: encryptedMfaSecret,
          },
        },
      },
      include: { platformAdmin: true },
    });
    tempMfaAdminId = tempAdminUser.id;

    let stepIdx = 0;
    for (const host of testHosts) {
      const origin = `http://${host}`;

      const admLoginRes = await fetch(`${origin}/api/admin/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ email: tempAdminEmail, password: adminPass }),
      });
      assert.equal(admLoginRes.status, 200);
      const admLoginJson = (await admLoginRes.json()) as { mfaRequired: boolean };
      assert.equal(admLoginJson.mfaRequired, true);

      const admSetCookie = admLoginRes.headers.get("set-cookie");
      assert.ok(admSetCookie);
      assert.equal(
        /;\s*Secure\b/i.test(admSetCookie),
        false,
        `Plain HTTP admin login on ${origin} must NOT set Secure cookie`
      );
      const preMfaToken = extractCookieValue(admSetCookie, "everafter_admin_session");
      assert.ok(preMfaToken);
      const preMfaHeaders = { Cookie: `everafter_admin_session=${preMfaToken}` };

      // MFA cannot be bypassed before TOTP verify
      const bypassProbe = await fetch(`${origin}/admin`, {
        headers: preMfaHeaders,
        redirect: "manual",
      });
      assert.equal(bypassProbe.status, 307);
      assert.ok(bypassProbe.headers.get("location")?.includes("mfa=required"));

      const admMePre = await fetch(`${origin}/api/admin/auth/me`, {
        headers: preMfaHeaders,
      });
      assert.equal(admMePre.status, 200);
      const admMePreJson = (await admMePre.json()) as { admin?: { mfaVerified: boolean } };
      assert.equal(admMePreJson.admin?.mfaVerified, false);

      // Verify TOTP with distinct 30s time window so replay prevention stays intact across host iterations
      const totpTimestamp = Date.now() + stepIdx * 30_000;
      stepIdx += 1;
      const totpCode = generateTotpCode(plainMfaSecret, totpTimestamp);
      // Note: verifyTotpCodeWithStep checks +/- 1 step around Date.now(), so for iteration 0 we use current step;
      // wait until step boundary if needed? Using exact current Date.now() for first, and +30s is within window=1!
      const mfaVerifyRes = await fetch(`${origin}/api/admin/auth/mfa/verify`, {
        method: "POST",
        headers: {
          ...preMfaHeaders,
          "Content-Type": "application/json",
          Origin: origin,
        },
        body: JSON.stringify({ code: totpCode }),
      });
      assert.equal(mfaVerifyRes.status, 200, `MFA verify failed on ${origin}`);
      const verifiedToken = extractCookieValue(
        mfaVerifyRes.headers.get("set-cookie"),
        "everafter_admin_session"
      );
      assert.ok(verifiedToken && verifiedToken !== preMfaToken, "Admin session must rotate after MFA verify");
      const postMfaHeaders = { Cookie: `everafter_admin_session=${verifiedToken}` };

      const admDash = await fetch(`${origin}/admin`, {
        headers: postMfaHeaders,
        redirect: "manual",
      });
      assert.equal(admDash.status, 200, `Verified Super Admin must open /admin on ${origin}`);

      const admSettings = await fetch(`${origin}/admin/settings`, {
        headers: postMfaHeaders,
        redirect: "manual",
      });
      assert.equal(admSettings.status, 200, `Verified Super Admin must open /admin/settings on ${origin}`);

      // Logout clears admin cookie & session
      const admLogout = await fetch(`${origin}/api/admin/auth/logout`, {
        method: "POST",
        headers: { ...postMfaHeaders, Origin: origin },
      });
      assert.equal(admLogout.status, 200);
      const afterAdmLogout = await fetch(`${origin}/admin`, {
        headers: postMfaHeaders,
        redirect: "manual",
      });
      assert.equal(afterAdmLogout.status, 307);
    }
    console.log("PASS [3/4]: Super Admin MFA challenge, TOTP verification, /admin & logout verified on localhost & LAN IP");

    // 4. Simulated HTTPS Reverse Proxy Secure Cookie & Security Boundaries
    const lanOrigin = `http://${testHosts[testHosts.length - 1]}`;
    const httpsProxyLogin = await fetch("https://everafter.example.com/api/auth/login".replace("https://everafter.example.com", lanOrigin), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-Proto": "https",
        "X-Forwarded-Host": "everafter.example.com",
        Origin: "https://everafter.example.com",
      },
      body: JSON.stringify({
        email: "ahmad@everafter.id",
        password: "Password123!",
      }),
    });
    assert.equal(httpsProxyLogin.status, 200);
    const httpsCookie = httpsProxyLogin.headers.get("set-cookie") ?? "";
    assert.ok(
      /;\s*Secure\b/i.test(httpsCookie),
      "Behind HTTPS reverse proxy (X-Forwarded-Proto: https), Set-Cookie MUST include Secure"
    );

    // Expired session rejected
    const expUser = await prisma.user.create({
      data: {
        email: `expired-lan-${Date.now()}@test.everafter.id`,
        name: "Expired Session User",
        passwordHash: await hashPassword("ExpiredPass123!"),
        emailVerifiedAt: new Date(),
      },
    });
    expiredUserId = expUser.id;
    const rawExpiredToken = crypto.randomBytes(32).toString("hex");
    await prisma.accountSession.create({
      data: {
        userId: expUser.id,
        tokenHash: hashToken(rawExpiredToken),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const expMeRes = await fetch(`${lanOrigin}/api/auth/me`, {
      headers: { Cookie: `everafter_session=${rawExpiredToken}` },
    });
    assert.equal(expMeRes.status, 401, "Expired DB session must return 401");

    // Cross-origin CSRF blocked even with LAN host
    const csrfRes = await fetch(`${lanOrigin}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({ email: "ahmad@everafter.id", password: "Password123!" }),
    });
    assert.equal(csrfRes.status, 403);

    console.log("PASS [4/4]: HTTPS reverse-proxy Secure cookie, expired session & security guards verified");
    console.log("\nALL PHASE 13 AUTH / COOKIE / LAN IP / MFA TESTS PASSED!");
  } finally {
    if (tempMfaAdminId) {
      await prisma.platformAuditLog
        .deleteMany({ where: { actorUserId: tempMfaAdminId } })
        .catch(() => {});
      await prisma.user.deleteMany({ where: { id: tempMfaAdminId } }).catch(() => {});
    }
    if (expiredUserId) {
      await prisma.user.deleteMany({ where: { id: expiredUserId } }).catch(() => {});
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

runTests().catch((err) => {
  console.error("PHASE 13 AUTH LAN TEST FAILED:", err);
  process.exit(1);
});
