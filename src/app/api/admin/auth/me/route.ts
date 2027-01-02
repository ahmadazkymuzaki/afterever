import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  AuthorizationError,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import {
  getCurrentAdminSession,
  logPlatformAudit,
  requireSuperAdminApi,
} from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSettingNumber } from "@/lib/settings/service";

const updateAdminAccountSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email tidak valid.").max(160),
  currentPassword: z
    .string()
    .min(1, "Masukkan password saat ini untuk konfirmasi keamanan."),
  newPassword: z.string().max(100).optional(),
});

export async function GET() {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ admin: null }, { status: 401 });
  }

  return NextResponse.json({
    admin: {
      id: session.admin.id,
      role: session.admin.role,
      mfaEnabled: session.admin.mfaEnabled,
      mfaVerified: session.mfaVerified,
      user: session.admin.user,
    },
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const { session, admin, user } = await requireSuperAdminApi();
    const ip = getClientIp(req.headers);

    const limit = checkRateLimit(`admin-account-update:${user.id}`, 10, 15 * 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan perubahan akun. Tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const raw = await req.json();
    const parsed = updateAdminAccountSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data akun tidak valid." },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
    });
    if (!dbUser) {
      return NextResponse.json({ error: "Akun Super Admin tidak ditemukan." }, { status: 404 });
    }

    const passwordMatches = await verifyPassword(
      parsed.data.currentPassword,
      dbUser.passwordHash
    );
    if (!passwordMatches) {
      return NextResponse.json(
        { error: "Password saat ini tidak sesuai." },
        { status: 400 }
      );
    }

    const nextName = parsed.data.name.trim();
    const nextEmail = parsed.data.email.trim().toLowerCase();
    const rawNewPw = (parsed.data.newPassword ?? "").trim();

    if (nextEmail !== dbUser.email.toLowerCase()) {
      const duplicate = await prisma.user.findUnique({
        where: { email: nextEmail },
        select: { id: true },
      });
      if (duplicate && duplicate.id !== dbUser.id) {
        return NextResponse.json(
          { error: "Email tersebut sudah terdaftar pada akun lain." },
          { status: 409 }
        );
      }
    }

    let nextPasswordHash: string | undefined;
    if (rawNewPw.length > 0) {
      const minLen = Math.max(8, await getSettingNumber("password_min_length", 8));
      if (rawNewPw.length < minLen) {
        return NextResponse.json(
          { error: `Password baru minimal ${minLen} karakter.` },
          { status: 400 }
        );
      }
      nextPasswordHash = await hashPassword(rawNewPw);
    }

    const emailChanged = nextEmail !== dbUser.email.toLowerCase();
    const nameChanged = nextName !== dbUser.name;
    const passwordChanged = Boolean(nextPasswordHash);

    const updatedUser = await prisma.$transaction(async (tx) => {
      const saved = await tx.user.update({
        where: { id: dbUser.id },
        data: {
          name: nextName,
          email: nextEmail,
          emailVerifiedAt: dbUser.emailVerifiedAt ?? new Date(),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
        },
      });

      // Revoke any other sessions if credentials changed, keeping current admin session active
      if (emailChanged || passwordChanged) {
        await tx.accountSession.deleteMany({
          where: { userId: dbUser.id },
        });
        await tx.adminSession.deleteMany({
          where: {
            adminId: admin.id,
            id: { not: session.id },
          },
        });
      }

      return saved;
    });

    const changedParts: string[] = [];
    if (nameChanged) changedParts.push("nama");
    if (emailChanged) changedParts.push(`email (${dbUser.email} -> ${nextEmail})`);
    if (passwordChanged) changedParts.push("password");

    await logPlatformAudit({
      actorUserId: updatedUser.id,
      actorEmail: updatedUser.email,
      action: "UPDATE_SUPER_ADMIN_ACCOUNT",
      targetType: "ADMIN",
      targetId: admin.id,
      summary:
        changedParts.length > 0
          ? `Memperbarui kredensial Super Admin: ${changedParts.join(", ")}`
          : "Menyimpan profil Super Admin tanpa perubahan",
      metadata: {
        nameChanged,
        emailChanged,
        passwordChanged,
      },
      ipAddress: ip,
    });

    return NextResponse.json({
      user: updatedUser,
      passwordChanged,
      emailChanged,
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Admin Auth Me PATCH] Error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui akun Super Admin." },
      { status: 500 }
    );
  }
}
