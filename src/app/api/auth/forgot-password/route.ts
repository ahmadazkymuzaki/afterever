import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAuthToken } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { getResolvedEmailConfig } from "@/lib/email/service";
import { dispatchPlatformNotification } from "@/lib/notifications/dispatcher";
import { getPublicPlatformSettings } from "@/lib/settings/service";

const schema = z.object({
  email: z.string().trim().email("Format email tidak valid.").toLowerCase(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`forgot:${ip}`, 8, 15 * 60 * 1000);
    if (!limit.allowed) {
      logSecurityEvent({
        level: "warn",
        category: "RATE_LIMIT",
        event: "FORGOT_PASSWORD_THROTTLED",
        ip,
        path: "/api/auth/forgot-password",
        status: 429,
      });
      return NextResponse.json(
        { error: "Terlalu banyak permintaan reset. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Email tidak valid." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });

    let devResetUrl: string | undefined;
    if (user) {
      const { rawToken } = await createAuthToken(user.id, "PASSWORD_RESET", 60);
      const [publicSettings, emailCfg] = await Promise.all([
        getPublicPlatformSettings(),
        getResolvedEmailConfig(),
      ]);
      const resetUrl = `${publicSettings.appUrl}/reset-password?token=${rawToken}`;
      if (emailCfg.enabled && emailCfg.isConfigured) {
        void dispatchPlatformNotification({
          event: "password_reset",
          email: user.email,
          recipientName: user.name,
          userId: user.id,
          data: { resetUrl },
        });
      } else if (process.env.NODE_ENV !== "production") {
        devResetUrl = resetUrl;
      }
    }

    return NextResponse.json({
      message:
        "Jika email terdaftar, tautan pengaturan ulang kata sandi telah dibuat.",
      ...(devResetUrl ? { devResetUrl } : {}),
    });
  } catch (err) {
    console.error("[Forgot Password] Error:", err);
    return NextResponse.json(
      { error: "Gagal memproses permintaan." },
      { status: 500 }
    );
  }
}
