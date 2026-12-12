import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAuthToken, createSession, hashPassword } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getResolvedEmailConfig } from "@/lib/email/service";
import { dispatchPlatformNotification } from "@/lib/notifications/dispatcher";
import { getPublicPlatformSettings, getSettingNumber } from "@/lib/settings/service";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email tidak valid.").toLowerCase(),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .max(100),
  phone: z.string().trim().max(30).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan pendaftaran. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid." },
        { status: 400 }
      );
    }

    const { name, email, password, phone } = parsed.data;
    const minPasswordLen = await getSettingNumber("password_min_length", 8);
    if (password.length < minPasswordLen) {
      return NextResponse.json(
        { error: `Kata sandi minimal ${minPasswordLen} karakter.` },
        { status: 400 }
      );
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Email sudah terdaftar. Silakan masuk atau gunakan email lain." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        profile: {
          create: {
            phone: phone || null,
          },
        },
      },
    });

    const { rawToken } = await createAuthToken(user.id, "EMAIL_VERIFY", 24 * 60);
    await createSession(user.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
      requestHeaders: req.headers,
      requestUrl: req.url,
    });

    const [publicSettings, emailCfg] = await Promise.all([
      getPublicPlatformSettings(),
      getResolvedEmailConfig(),
    ]);
    const appUrl = publicSettings.appUrl;
    const verificationUrl = `${appUrl}/verify-email?token=${rawToken}`;
    const emailActive = emailCfg.enabled && emailCfg.isConfigured;

    if (emailActive) {
      void dispatchPlatformNotification({
        event: "email_verification",
        email: user.email,
        phone: phone || null,
        recipientName: user.name,
        userId: user.id,
        data: { verificationUrl },
      });
      void dispatchPlatformNotification({
        event: "registration",
        email: user.email,
        phone: phone || null,
        recipientName: user.name,
        userId: user.id,
        data: { dashboardUrl: `${appUrl}/onboarding` },
      });
    }

    const showDevVerificationUrl =
      !emailActive && process.env.NODE_ENV !== "production";

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
        redirectTo: "/onboarding",
        ...(showDevVerificationUrl ? { verificationUrl } : {}),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Register] Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mendaftarkan akun." },
      { status: 500 }
    );
  }
}
