import crypto from "crypto";
import QRCode from "qrcode";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";
import { SecretCryptoError } from "@/lib/settings/crypto";
import {
  buildOtpAuthUri,
  consumeTotpStep,
  decryptMfaSecret,
  encryptMfaSecret,
  generateTotpSecret,
  verifyTotpCodeWithStep,
} from "@/lib/totp";

const PENDING_MFA_TTL_MS = 10 * 60 * 1000;
const pendingMfaSecrets = new Map<string, { secret: string; expiresAt: number }>();

const postSchema = z.object({
  action: z.enum(["INITIATE", "ENABLE", "DISABLE"]),
  secret: z.string().trim().optional(),
  code: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { session, admin, user } = await requireSuperAdminApi();
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Permintaan MFA tidak valid." }, { status: 400 });
    }

    const { action, secret, code } = parsed.data;
    const ip = getClientIp(req.headers);

    if (action === "INITIATE") {
      if (admin.mfaEnabled) {
        return NextResponse.json(
          { error: "MFA sudah aktif. Nonaktifkan MFA terlebih dahulu." },
          { status: 409 }
        );
      }
      const nextSecret = generateTotpSecret();
      pendingMfaSecrets.set(admin.id, {
        secret: nextSecret,
        expiresAt: Date.now() + PENDING_MFA_TTL_MS,
      });
      const otpauthUri = buildOtpAuthUri(user.email, nextSecret);
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });

      await logPlatformAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "ADMIN_MFA_INITIATE",
        targetType: "ADMIN",
        targetId: admin.id,
        summary: `Memulai penyiapan MFA TOTP untuk ${user.email}`,
        ipAddress: ip,
      });

      return NextResponse.json({ secret: nextSecret, otpauthUri, qrDataUrl });
    }

    if (action === "ENABLE") {
      const setupLimit = checkRateLimit(`admin-mfa-setup:${admin.id}`, 10, 5 * 60 * 1000);
      if (!setupLimit.allowed) {
        return NextResponse.json(
          { error: "Terlalu banyak percobaan aktivasi MFA. Tunggu beberapa menit." },
          { status: 429, headers: { "Retry-After": String(setupLimit.retryAfterSeconds) } }
        );
      }

      if (admin.mfaEnabled) {
        return NextResponse.json(
          { error: "MFA sudah aktif. Nonaktifkan MFA terlebih dahulu." },
          { status: 409 }
        );
      }

      const pending = pendingMfaSecrets.get(admin.id);
      if (!pending || pending.expiresAt < Date.now()) {
        pendingMfaSecrets.delete(admin.id);
        return NextResponse.json(
          { error: "Sesi penyiapan MFA tidak ditemukan atau kedaluwarsa. Mulai ulang penyiapan." },
          { status: 400 }
        );
      }

      if (secret) {
        const providedBuf = Buffer.from(secret, "utf8");
        const pendingBuf = Buffer.from(pending.secret, "utf8");
        if (
          providedBuf.length !== pendingBuf.length ||
          !crypto.timingSafeEqual(providedBuf, pendingBuf)
        ) {
          return NextResponse.json(
            { error: "Secret MFA tidak cocok dengan penyiapan yang sedang aktif." },
            { status: 400 }
          );
        }
      }

      const verification = code
        ? verifyTotpCodeWithStep(pending.secret, code)
        : { valid: false, step: null };
      if (!verification.valid || verification.step === null) {
        return NextResponse.json(
          { error: "Kode verifikasi 6 digit tidak sesuai dengan secret authenticator." },
          { status: 400 }
        );
      }

      consumeTotpStep(admin.id, verification.step);
      const encryptedSecret = encryptMfaSecret(pending.secret);
      pendingMfaSecrets.delete(admin.id);
      resetRateLimit(`admin-mfa-setup:${admin.id}`);

      await prisma.$transaction([
        prisma.platformAdmin.update({
          where: { id: admin.id },
          data: {
            mfaEnabled: true,
            mfaSecret: encryptedSecret,
            mfaVerifiedAt: new Date(),
          },
        }),
        prisma.adminSession.update({
          where: { id: session.id },
          data: { mfaVerified: true },
        }),
      ]);

      await logPlatformAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "ADMIN_MFA_ENABLE",
        targetType: "ADMIN",
        targetId: admin.id,
        summary: `Mengaktifkan MFA TOTP pada akun Super Admin ${user.email}`,
        ipAddress: ip,
      });

      return NextResponse.json({ mfaEnabled: true });
    }

    const disableAcctKey = `admin-mfa-disable:${admin.id}`;
    const disableIpKey = `admin-mfa-disable-ip:${ip}`;
    const disableAcctLimit = checkRateLimit(disableAcctKey, 5, 5 * 60 * 1000);
    const disableIpLimit = checkRateLimit(disableIpKey, 15, 5 * 60 * 1000);
    if (!disableAcctLimit.allowed || !disableIpLimit.allowed) {
      const retryAfter = Math.max(
        disableAcctLimit.retryAfterSeconds,
        disableIpLimit.retryAfterSeconds
      );
      return NextResponse.json(
        { error: "Terlalu banyak percobaan menonaktifkan MFA. Tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    if (!admin.mfaEnabled || !admin.mfaSecret || !code) {
      return NextResponse.json(
        { error: "Masukkan kode TOTP aktif untuk menonaktifkan MFA." },
        { status: 400 }
      );
    }

    const plainMfaSecret = decryptMfaSecret(admin.mfaSecret);
    const disableVerify = verifyTotpCodeWithStep(plainMfaSecret, code);
    if (
      !disableVerify.valid ||
      disableVerify.step === null ||
      !consumeTotpStep(admin.id, disableVerify.step)
    ) {
      return NextResponse.json(
        { error: "Masukkan kode TOTP aktif untuk menonaktifkan MFA." },
        { status: 400 }
      );
    }

    resetRateLimit(disableAcctKey);
    resetRateLimit(disableIpKey);

    await prisma.platformAdmin.update({
      where: { id: admin.id },
      data: { mfaEnabled: false, mfaSecret: null },
    });

    await logPlatformAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "ADMIN_MFA_DISABLE",
      targetType: "ADMIN",
      targetId: admin.id,
      summary: `Menonaktifkan MFA TOTP pada akun Super Admin ${user.email}`,
      ipAddress: ip,
    });

    return NextResponse.json({ mfaEnabled: false });
  } catch (err) {
    if (err instanceof SecretCryptoError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal mengelola MFA admin." }, { status: 500 });
  }
}
