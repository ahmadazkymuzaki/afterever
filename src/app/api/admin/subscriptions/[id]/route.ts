import { addDays } from "date-fns";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";

const patchSchema = z.object({
  planId: z.string().optional(),
  status: z.enum(["TRIAL", "ACTIVE", "PAST_DUE", "EXPIRED", "CANCELLED"]).optional(),
  extendDays: z.coerce.number().int().min(1).max(3650).optional(),
  cancelReason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;
    const existing = await prisma.subscription.findUnique({
      where: { id },
      include: { workspace: true, plan: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Langganan tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data perubahan tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const targetPlan = d.planId
      ? await prisma.subscriptionPlan.findUnique({ where: { id: d.planId } })
      : existing.plan;
    if (!targetPlan) {
      return NextResponse.json({ error: "Paket tujuan tidak ditemukan." }, { status: 404 });
    }

    const baseExpiry = existing.expiresAt && existing.expiresAt > new Date()
      ? existing.expiresAt
      : new Date();
    const nextExpiresAt = d.extendDays
      ? addDays(baseExpiry, d.extendDays)
      : d.planId && targetPlan.durationDays
        ? addDays(new Date(), targetPlan.durationDays)
        : existing.expiresAt;

    const updated = await prisma.subscription.update({
      where: { id },
      data: {
        ...(d.planId ? { planId: d.planId } : {}),
        ...(d.status ? { status: d.status } : {}),
        ...(nextExpiresAt !== undefined ? { expiresAt: nextExpiresAt, renewsAt: nextExpiresAt } : {}),
        ...(d.status === "CANCELLED"
          ? { cancelledAt: new Date(), cancelReason: d.cancelReason || "Diubah oleh Super Admin" }
          : {}),
      },
      include: { plan: true, workspace: true },
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "UPDATE_SUBSCRIPTION",
      targetType: "SUBSCRIPTION",
      targetId: updated.id,
      summary: `Mengubah langganan workspace ${updated.workspace.name}: paket ${updated.plan.code}, status ${updated.status}`,
      metadata: d,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ subscription: updated });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui langganan." },
      { status: 500 }
    );
  }
}
