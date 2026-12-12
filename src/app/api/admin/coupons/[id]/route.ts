import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  description: z.string().trim().max(300).nullable().optional(),
  maxRedemptions: z.coerce.number().int().min(1).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data kupon tidak valid." }, { status: 400 });
    }

    const coupon = await prisma.coupon.update({
      where: { id },
      data: parsed.data,
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "UPDATE_COUPON",
      targetType: "COUPON",
      targetId: coupon.id,
      summary: `Memperbarui kupon ${coupon.code} (aktif: ${coupon.isActive})`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ coupon });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui kupon." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;
    const deleted = await prisma.coupon.delete({ where: { id } });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "DELETE_COUPON",
      targetType: "COUPON",
      targetId: id,
      summary: `Menghapus kupon ${deleted.code}`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus kupon." }, { status: 500 });
  }
}
