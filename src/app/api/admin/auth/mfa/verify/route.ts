import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminSession,
  getCurrentAdminSession,
  logPlatformAudit,
} from "@/lib/admin-auth";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";
import { logAuthDiagnostic } from "@/lib/cookie-security";
import { logSecurityEvent } from "@/lib/security-log";
import { prisma } from "@/lib/prisma";
import {
  consumeTotpStep,
  decryptMfaSecret,
  verifyTotpCodeWithStep,
} from "@/lib/totp";

const schema = z.object({
  code: z.string().trim().min(6, "Masukkan 6 digit kode TOTP."),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const session = await getCurrentAdminSession();
    if (!session) {
      logAuthDiagnostic({
        level: "warn",
        event: "ADMIN_MFA_SESSION_MISSING",
        ip,
        path: "/api/admin/auth/mfa/verify",
        reqHeaders: req.headers,
        reqUrl: req.url,
        status: 401,
        detail: { reason: "Admin session cookie absent or expired" },
      });
      return NextResponse.json(
        { error: "Sesi admin tidak ditemukan. Silakan login kembali." },
        { status: 401 }
      );
    }
    const mfaKey = `admin-mfa:${session.admin.id}:${ip}`;
    const mfaAcctKey = `admin-mfa-acct:${session.admin.id}`;
    const limit = checkRateLimit(mfaKey, 5, 5 * 60 * 1000);
    const acctLimit = checkRateLimit(mfaAcctKey, 5, 5 * 60 * 1000);
    if (!limit.allowed || !acctLimit.allowed) {
      const retryAfter = Math.max(limit.retryAfterSeconds, acctLimit.retryAfterSeconds);
      logSecurityEvent({
        level: "warn",
        category: "RATE_LIMIT",
        event: "ADMIN_MFA_THROTTLED",
        ip,
        actorId: session.admin.user.id,
        path: "/api/admin/auth/mfa/verify",
        status: 429,
      });
      return NextResponse.json(
        { error: "Terlalu banyak percobaan MFA. Tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Kode MFA tidak valid." },
        { status: 400 }
      );
    }

    if (!session.admin.mfaEnabled || !session.admin.mfaSecret) {
      return NextResponse.json({ ok: true, redirectTo: "/admin" });
    }

    const plainSecret = decryptMfaSecret(session.admin.mfaSecret);
    const verification = verifyTotpCodeWithStep(plainSecret, parsed.data.code);
    if (
      !verification.valid ||
      verification.step === null ||
      !consumeTotpStep(session.admin.id, verification.step)
    ) {
      logSecurityEvent({
        level: "warn",
        category: "AUTH",
        event: "ADMIN_MFA_FAILED",
        ip,
        actorId: session.admin.user.id,
        path: "/api/admin/auth/mfa/verify",
        status: 401,
      });
      await logPlatformAudit({
        actorUserId: session.admin.user.id,
        actorEmail: session.admin.user.email,
        action: "ADMIN_MFA_FAILED",
        targetType: "ADMIN",
        targetId: session.admin.id,
        summary: `Verifikasi MFA gagal untuk ${session.admin.user.email}`,
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "Kode TOTP MFA salah atau sudah kedaluwarsa." },
        { status: 401 }
      );
    }

    resetRateLimit(mfaKey);
    resetRateLimit(mfaAcctKey);

    await prisma.$transaction([
      prisma.adminSession.deleteMany({
        where: { id: session.id },
      }),
      prisma.platformAdmin.update({
        where: { id: session.admin.id },
        data: { lastLoginAt: new Date(), mfaVerifiedAt: new Date() },
      }),
    ]);

    await createAdminSession(session.admin.id, {
      mfaVerified: true,
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
      requestHeaders: req.headers,
      requestUrl: req.url,
    });

    logAuthDiagnostic({
      event: "ADMIN_MFA_VERIFIED",
      actorId: session.admin.user.id,
      ip,
      path: "/api/admin/auth/mfa/verify",
      reqHeaders: req.headers,
      reqUrl: req.url,
      status: 200,
      detail: { redirectTo: "/admin" },
    });

    await logPlatformAudit({
      actorUserId: session.admin.user.id,
      actorEmail: session.admin.user.email,
      action: "ADMIN_MFA_VERIFY",
      targetType: "ADMIN",
      targetId: session.admin.id,
      summary: `Verifikasi MFA berhasil untuk ${session.admin.user.email}`,
      ipAddress: ip,
    });

    return NextResponse.json({ ok: true, redirectTo: "/admin" });
  } catch (err) {
    console.error("[Admin MFA Verify] Error:", err);
    return NextResponse.json(
      { error: "Gagal memverifikasi MFA." },
      { status: 500 }
    );
  }
}
