import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  getActiveWorkspaceForUser,
  verifyPassword,
} from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  isRateLimited,
  resetRateLimit,
} from "@/lib/rate-limit";
import { logAuthDiagnostic } from "@/lib/cookie-security";
import { logSecurityEvent } from "@/lib/security-log";

const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid.").toLowerCase(),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      logSecurityEvent({
        level: "warn",
        category: "RATE_LIMIT",
        event: "AUTH_LOGIN_IP_THROTTLED",
        ip,
        path: "/api/auth/login",
        status: 429,
      });
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login. Silakan tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data login tidak valid." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const acctKey = `login-acct:${email}`;
    const acctStatus = isRateLimited(acctKey, 8);
    if (!acctStatus.allowed) {
      logSecurityEvent({
        level: "warn",
        category: "AUTH",
        event: "AUTH_LOGIN_LOCKED",
        ip,
        path: "/api/auth/login",
        status: 429,
        detail: { email },
      });
      return NextResponse.json(
        {
          error:
            "Terlalu banyak percobaan gagal untuk akun ini. Silakan coba lagi beberapa menit.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(acctStatus.retryAfterSeconds) },
        }
      );
    }

    const DUMMY_BCRYPT_HASH =
      "$2b$12$C6UzMDM.H6dfI/f/IKxGhu6N9zP4W4zR5zK4y2Z1X0W9V8U7T6S5u";
    const user = await prisma.user.findUnique({ where: { email } });
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? DUMMY_BCRYPT_HASH
    );

    if (!user || !passwordMatches) {
      checkRateLimit(acctKey, 8, 15 * 60 * 1000);
      logSecurityEvent({
        level: "warn",
        category: "AUTH",
        event: "AUTH_LOGIN_FAILED",
        ip,
        path: "/api/auth/login",
        status: 401,
        detail: { email },
      });
      return NextResponse.json(
        { error: "Email atau kata sandi salah." },
        { status: 401 }
      );
    }

    resetRateLimit(acctKey);

    if (user.status === "SUSPENDED") {
      return NextResponse.json(
        {
          error: user.suspendedReason
            ? `Akun Anda ditangguhkan: ${user.suspendedReason}`
            : "Akun Anda sedang ditangguhkan oleh administrator platform.",
        },
        { status: 403 }
      );
    }

    await createSession(user.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
      requestHeaders: req.headers,
      requestUrl: req.url,
    });

    const workspace = await getActiveWorkspaceForUser(user.id);
    const redirectTo = workspace ? "/app/dashboard" : "/onboarding";

    logAuthDiagnostic({
      event: "AUTH_LOGIN_SUCCESS",
      actorId: user.id,
      ip,
      path: "/api/auth/login",
      reqHeaders: req.headers,
      reqUrl: req.url,
      status: 200,
      detail: { hasWorkspace: Boolean(workspace), redirectTo },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      hasWorkspace: Boolean(workspace),
      redirectTo,
    });
  } catch (err) {
    console.error("[Login] Error:", err);
    return NextResponse.json(
      { error: "Gagal memproses login." },
      { status: 500 }
    );
  }
}
