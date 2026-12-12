import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";

const patchSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  suspendedReason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;

    if (id === actor.id) {
      return NextResponse.json(
        { error: "Super Admin tidak dapat menangguhkan akunnya sendiri." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Status pengguna tidak valid." }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    const isSuspend = parsed.data.status === "SUSPENDED";
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id },
        data: {
          status: parsed.data.status,
          suspendedAt: isSuspend ? new Date() : null,
          suspendedReason: isSuspend
            ? parsed.data.suspendedReason || "Ditangguhkan oleh Super Admin"
            : null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          suspendedAt: true,
          suspendedReason: true,
        },
      });

      if (isSuspend) {
        await tx.accountSession.deleteMany({ where: { userId: id } });
        await tx.adminSession.deleteMany({ where: { admin: { userId: id } } });
      }

      return next;
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: isSuspend ? "SUSPEND_USER" : "ACTIVATE_USER",
      targetType: "USER",
      targetId: id,
      summary: isSuspend
        ? `Menangguhkan akun ${updated.email} (${updated.suspendedReason})`
        : `Mengaktifkan kembali akun ${updated.email}`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui status pengguna." },
      { status: 500 }
    );
  }
}
