import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { normalizeOtpTarget, OtpError, requestOtpChallenge } from "@/lib/otp";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";

const requestSchema = z.object({
  channel: z.enum(["WHATSAPP", "EMAIL"]),
  purpose: z.enum(["ACCOUNT_VERIFY", "LOGIN_OTP", "PASSWORD_RESET", "PHONE_VERIFY"]),
  target: z.string().trim().min(4).max(160),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const ipLimit = checkRateLimit(`otp-req-ip:${ip}`, 20, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      logSecurityEvent({
        level: "warn",
        category: "RATE_LIMIT",
        event: "OTP_REQUEST_IP_THROTTLED",
        ip,
        path: "/api/auth/otp/request",
        status: 429,
      });
      return NextResponse.json(
        { error: "Terlalu banyak permintaan OTP. Silakan coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Format permintaan OTP tidak valid." },
        { status: 400 }
      );
    }

    const { channel, purpose, target } = parsed.data;
    const currentUser = await getCurrentUser();

    if (purpose === "PHONE_VERIFY") {
      if (!currentUser) {
        return NextResponse.json(
          { error: "Anda harus masuk untuk memverifikasi nomor WhatsApp." },
          { status: 401 }
        );
      }
      if (channel !== "WHATSAPP") {
        return NextResponse.json(
          { error: "Verifikasi nomor telepon hanya mendukung kanal WhatsApp." },
          { status: 400 }
        );
      }
    }

    if (purpose === "ACCOUNT_VERIFY" && !currentUser) {
      return NextResponse.json(
        { error: "Anda harus masuk untuk memverifikasi akun." },
        { status: 401 }
      );
    }

    if (currentUser && purpose === "ACCOUNT_VERIFY" && channel === "EMAIL") {
      if (target.trim().toLowerCase() !== currentUser.email.toLowerCase()) {
        logSecurityEvent({
          level: "warn",
          category: "ACCESS_CONTROL",
          event: "OTP_EMAIL_TARGET_MISMATCH",
          ip,
          actorId: currentUser.id,
          path: "/api/auth/otp/request",
          status: 403,
        });
        return NextResponse.json(
          { error: "Alamat email verifikasi harus sesuai dengan email akun Anda." },
          { status: 403 }
        );
      }
    }

    let userId = currentUser?.id ?? null;
    let recipientName = currentUser?.name;

    if (!currentUser) {
      if (channel === "EMAIL") {
        const user = await prisma.user.findUnique({
          where: { email: target.trim().toLowerCase() },
          select: { id: true, name: true, status: true },
        });
        if (!user || user.status === "SUSPENDED") {
          return NextResponse.json({
            sent: true,
            channel,
            message: "Jika akun terdaftar dan aktif, kode OTP telah dikirim.",
          });
        }
        userId = user.id;
        recipientName = user.name;
      } else {
        const normalizedPhone = normalizeOtpTarget("WHATSAPP", target);
        const localPhone = normalizedPhone.startsWith("62")
          ? `0${normalizedPhone.slice(2)}`
          : normalizedPhone;
        const profile = await prisma.userProfile.findFirst({
          where: {
            OR: [{ phone: normalizedPhone }, { phone: localPhone }],
          },
          include: {
            user: { select: { id: true, name: true, status: true } },
          },
        });
        if (!profile?.user || profile.user.status === "SUSPENDED") {
          return NextResponse.json({
            sent: true,
            channel,
            message: "Jika akun terdaftar dan aktif, kode OTP telah dikirim.",
          });
        }
        userId = profile.user.id;
        recipientName = profile.user.name;
      }
    }

    const res = await requestOtpChallenge({
      userId,
      recipientName,
      channel,
      purpose,
      target,
      ipAddress: ip,
    });

    return NextResponse.json({
      sent: true,
      channel: res.channel,
      expiresAt: res.expiresAt.toISOString(),
      cooldownSeconds: res.cooldownSeconds,
      expiryMinutes: res.expiryMinutes,
      message: `Kode OTP telah dikirim melalui ${channel === "WHATSAPP" ? "WhatsApp" : "Email"
        }.`,
    });
  } catch (err) {
    if (err instanceof OtpError) {
      return NextResponse.json(
        {
          error: err.message,
          retryAfterSeconds: err.retryAfterSeconds,
        },
        {
          status: err.status,
          headers: err.retryAfterSeconds
            ? { "Retry-After": String(err.retryAfterSeconds) }
            : undefined,
        }
      );
    }
    return NextResponse.json(
      { error: "Gagal memproses pengiriman kode OTP." },
      { status: 500 }
    );
  }
}
