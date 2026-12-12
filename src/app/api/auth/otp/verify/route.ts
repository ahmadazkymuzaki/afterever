import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createAuthToken,
  createSession,
  getActiveWorkspaceForUser,
} from "@/lib/auth";
import { OtpError, verifyOtpChallenge } from "@/lib/otp";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const verifySchema = z.object({
  channel: z.enum(["WHATSAPP", "EMAIL"]),
  purpose: z.enum(["ACCOUNT_VERIFY", "LOGIN_OTP", "PASSWORD_RESET", "PHONE_VERIFY"]),
  target: z.string().trim().min(4).max(160),
  code: z.string().trim().regex(/^\d{6}$/, "Kode OTP harus 6 digit angka."),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`otp-verify:${ip}`, 20, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan verifikasi OTP. Silakan tunggu sebentar." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Kode OTP tidak valid." },
        { status: 400 }
      );
    }

    const result = await verifyOtpChallenge(parsed.data);

    let redirectTo: string | undefined;
    let resetToken: string | undefined;

    if (result.userId) {
      const user = await prisma.user.findUnique({
        where: { id: result.userId },
        select: { id: true, status: true },
      });
      if (!user || user.status === "SUSPENDED") {
        return NextResponse.json(
          { error: "Akun tidak ditemukan atau ditangguhkan." },
          { status: 403 }
        );
      }

      if (parsed.data.purpose === "LOGIN_OTP") {
        await createSession(user.id, {
          userAgent: req.headers.get("user-agent"),
          ipAddress: getClientIp(req.headers),
          requestHeaders: req.headers,
          requestUrl: req.url,
        });
        const workspace = await getActiveWorkspaceForUser(user.id);
        redirectTo = workspace ? "/app/dashboard" : "/onboarding";
      } else if (parsed.data.purpose === "PASSWORD_RESET") {
        const tokenObj = await createAuthToken(user.id, "PASSWORD_RESET", 30);
        resetToken = tokenObj.rawToken;
      }
    }

    return NextResponse.json({
      verified: true,
      channel: result.channel,
      purpose: result.purpose,
      redirectTo,
      resetToken,
      message: "Kode OTP berhasil diverifikasi.",
    });
  } catch (err) {
    if (err instanceof OtpError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memverifikasi kode OTP." },
      { status: 500 }
    );
  }
}
