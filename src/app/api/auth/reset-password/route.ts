import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { consumeAuthToken, hashPassword } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSettingNumber } from "@/lib/settings/service";

const schema = z.object({
  token: z.string().min(10, "Token tidak valid."),
  password: z.string().min(8, "Kata sandi baru minimal 8 karakter.").max(100),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`reset-password:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan reset kata sandi. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
        { status: 400 }
      );
    }

    const minPasswordLen = await getSettingNumber("password_min_length", 8);
    if (parsed.data.password.length < minPasswordLen) {
      return NextResponse.json(
        { error: `Kata sandi baru minimal ${minPasswordLen} karakter.` },
        { status: 400 }
      );
    }

    const record = await consumeAuthToken(parsed.data.token, "PASSWORD_RESET");
    if (!record) {
      return NextResponse.json(
        { error: "Token reset kata sandi tidak valid atau sudah kedaluwarsa." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.accountSession.deleteMany({
        where: { userId: record.userId },
      }),
      prisma.adminSession.deleteMany({
        where: { admin: { userId: record.userId } },
      }),
      prisma.authToken.updateMany({
        where: {
          userId: record.userId,
          type: "PASSWORD_RESET",
          usedAt: null,
        },
        data: { usedAt: new Date() },
      }),
    ]);

    return NextResponse.json({
      message: "Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.",
    });
  } catch (err) {
    console.error("[Reset Password] Error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui kata sandi." },
      { status: 500 }
    );
  }
}
