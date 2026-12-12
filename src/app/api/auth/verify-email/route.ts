import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { consumeAuthToken } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({
  token: z.string().min(10, "Token verifikasi tidak valid."),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`verify-email:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan verifikasi. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Token verifikasi tidak valid." },
        { status: 400 }
      );
    }

    const record = await consumeAuthToken(parsed.data.token, "EMAIL_VERIFY");
    if (!record) {
      return NextResponse.json(
        { error: "Token verifikasi tidak valid atau sudah kedaluwarsa." },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    });

    return NextResponse.json({
      message: "Email Anda berhasil diverifikasi.",
    });
  } catch (err) {
    console.error("[Verify Email] Error:", err);
    return NextResponse.json(
      { error: "Gagal memverifikasi email." },
      { status: 500 }
    );
  }
}
