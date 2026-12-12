import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  createSession,
  getActiveWorkspaceForUser,
  hashPassword,
  requireUserApi,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logSecurityEvent } from "@/lib/security-log";
import { getSettingNumber } from "@/lib/settings/service";
import { deleteStoredFileByUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).nullable().optional(),
  bio: z.string().trim().max(300).nullable().optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL avatar tidak valid.",
    })
    .nullable()
    .optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(100).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUserApi();
    const ip = getClientIp(req.headers);
    const body = await req.json();
    const parsed = profileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data profil tidak valid." },
        { status: 400 }
      );
    }

    const { name, phone, bio, avatarUrl, currentPassword, newPassword } = parsed.data;

    let nextPasswordHash: string | undefined;
    if (newPassword) {
      const pwLimit = checkRateLimit(`profile-pw:${user.id}`, 8, 15 * 60_000);
      if (!pwLimit.allowed) {
        return NextResponse.json(
          { error: "Terlalu banyak percobaan ubah kata sandi. Tunggu beberapa menit." },
          { status: 429, headers: { "Retry-After": String(pwLimit.retryAfterSeconds) } }
        );
      }

      const minPasswordLen = await getSettingNumber("password_min_length", 8);
      if (newPassword.length < minPasswordLen) {
        return NextResponse.json(
          { error: `Kata sandi baru minimal ${minPasswordLen} karakter.` },
          { status: 400 }
        );
      }

      if (!currentPassword || !(await verifyPassword(currentPassword, user.passwordHash))) {
        return NextResponse.json(
          { error: "Kata sandi saat ini tidak sesuai." },
          { status: 400 }
        );
      }
      nextPasswordHash = await hashPassword(newPassword);
    }

    const prevAvatarUrl = user.profile?.avatarUrl ?? null;
    const prevPhone = user.profile?.phone ?? null;
    const nextPhone = phone !== undefined ? phone || null : prevPhone;
    const nextBio = bio !== undefined ? bio || null : user.profile?.bio ?? null;
    const nextAvatarUrl =
      avatarUrl !== undefined ? avatarUrl || null : prevAvatarUrl;
    const phoneChanged = phone !== undefined && nextPhone !== prevPhone;

    const updated = await prisma.$transaction(async (tx) => {
      const savedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          name,
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          ...(phoneChanged ? { phoneVerifiedAt: null } : {}),
          profile: {
            upsert: {
              create: {
                phone: nextPhone,
                bio: nextBio,
                avatarUrl: nextAvatarUrl,
              },
              update: {
                ...(phone !== undefined ? { phone: nextPhone } : {}),
                ...(bio !== undefined ? { bio: nextBio } : {}),
                ...(avatarUrl !== undefined ? { avatarUrl: nextAvatarUrl } : {}),
              },
            },
          },
        },
        include: { profile: true },
      });

      if (nextPasswordHash) {
        await tx.accountSession.deleteMany({
          where: { userId: user.id },
        });
        await tx.adminSession.deleteMany({
          where: { admin: { userId: user.id } },
        });
      }

      return savedUser;
    });

    if (
      avatarUrl !== undefined &&
      prevAvatarUrl &&
      prevAvatarUrl !== nextAvatarUrl
    ) {
      const active = await getActiveWorkspaceForUser(user.id);
      if (active) {
        await deleteStoredFileByUrl(active.workspace.id, prevAvatarUrl).catch(() => {});
      }
    }

    if (nextPasswordHash) {
      await createSession(user.id, {
        userAgent: req.headers.get("user-agent"),
        ipAddress: ip,
        requestHeaders: req.headers,
        requestUrl: req.url,
      });
      logSecurityEvent({
        level: "info",
        category: "AUTH",
        event: "PASSWORD_CHANGED_SESSIONS_ROTATED",
        ip,
        actorId: user.id,
        path: "/api/profile",
      });
    }

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        profile: updated.profile,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Profile PATCH] Error:", err);
    return NextResponse.json({ error: "Gagal menyimpan profil." }, { status: 500 });
  }
}
