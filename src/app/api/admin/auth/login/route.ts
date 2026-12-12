import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { createAdminSession, logPlatformAudit } from "@/lib/admin-auth";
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
    const limit = checkRateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      logSecurityEvent({
        level: "warn",
        category: "RATE_LIMIT",
        event: "ADMIN_LOGIN_IP_THROTTLED",
        ip,
        path: "/api/admin/auth/login",
        status: 429,
      });
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login admin. Tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data login admin tidak valid." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const acctKey = `admin-login-acct:${email}`;
    const acctStatus = isRateLimited(acctKey, 6);
    if (!acctStatus.allowed) {
      logSecurityEvent({
        level: "warn",
        category: "AUTH",
        event: "ADMIN_LOGIN_LOCKED",
        ip,
        path: "/api/admin/auth/login",
        status: 429,
        detail: { email },
      });
      return NextResponse.json(
        {
          error:
            "Terlalu banyak percobaan gagal login admin. Silakan coba lagi nanti.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(acctStatus.retryAfterSeconds) },
        }
      );
    }

    const DUMMY_BCRYPT_HASH =
      "$2b$12$C6UzMDM.H6dfI/f/IKxGhu6N9zP4W4zR5zK4y2Z1X0W9V8U7T6S5u";
    const user = await prisma.user.findUnique({
      where: { email },
      include: { platformAdmin: true },
    });
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? DUMMY_BCRYPT_HASH
    );

    if (!user || !passwordMatches) {
      checkRateLimit(acctKey, 6, 15 * 60 * 1000);
      logSecurityEvent({
        level: "warn",
        category: "AUTH",
        event: "ADMIN_LOGIN_FAILED",
        ip,
        path: "/api/admin/auth/login",
        status: 401,
        detail: { email },
      });
      await logPlatformAudit({
        actorEmail: email,
        action: "ADMIN_LOGIN_FAILED",
        targetType: "ADMIN",
        summary: `Percobaan login admin gagal untuk ${email}`,
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "Email atau kata sandi Super Admin salah." },
        { status: 401 }
      );
    }

    resetRateLimit(acctKey);

    if (user.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Akun admin ini sedang ditangguhkan." },
        { status: 403 }
      );
    }

    if (
      !user.platformAdmin ||
      !user.platformAdmin.isActive ||
      user.platformAdmin.role !== "SUPER_ADMIN"
    ) {
      await logPlatformAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "ADMIN_PRIVILEGE_ESCALATION_BLOCKED",
        targetType: "ADMIN",
        targetId: user.id,
        summary: `Akses portal admin ditolak untuk akun non-admin ${user.email}`,
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "Akses ditolak: Akun ini tidak memiliki hak akses Super Admin." },
        { status: 403 }
      );
    }

    const mfaRequired = user.platformAdmin.mfaEnabled;

    await createAdminSession(user.platformAdmin.id, {
      mfaVerified: !mfaRequired,
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
      requestHeaders: req.headers,
      requestUrl: req.url,
    });

    if (!mfaRequired) {
      await prisma.platformAdmin.update({
        where: { id: user.platformAdmin.id },
        data: { lastLoginAt: new Date() },
      });
    }

    const redirectTo = mfaRequired ? "/admin/login?mfa=required" : "/admin";
    logAuthDiagnostic({
      event: "ADMIN_LOGIN_SUCCESS",
      actorId: user.id,
      ip,
      path: "/api/admin/auth/login",
      reqHeaders: req.headers,
      reqUrl: req.url,
      status: 200,
      detail: { mfaRequired, redirectTo },
    });

    await logPlatformAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "ADMIN_LOGIN",
      targetType: "ADMIN",
      targetId: user.platformAdmin.id,
      summary: mfaRequired
        ? `Login tahap 1 berhasil untuk ${user.email} (menunggu MFA)`
        : `Super Admin ${user.email} masuk ke portal admin`,
      ipAddress: ip,
    });

    return NextResponse.json({
      mfaRequired,
      redirectTo,
      admin: {
        id: user.platformAdmin.id,
        email: user.email,
        name: user.name,
        role: user.platformAdmin.role,
      },
    });
  } catch (err) {
    console.error("[Admin Login] Error:", err);
    return NextResponse.json(
      { error: "Gagal memproses login admin." },
      { status: 500 }
    );
  }
}
