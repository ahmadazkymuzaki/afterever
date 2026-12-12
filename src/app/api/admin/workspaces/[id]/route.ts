import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";

const patchSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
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
      return NextResponse.json({ error: "Status workspace tidak valid." }, { status: 400 });
    }

    const isSuspend = parsed.data.status === "SUSPENDED";
    const workspace = await prisma.weddingWorkspace.update({
      where: { id },
      data: {
        status: parsed.data.status,
        suspendedAt: isSuspend ? new Date() : null,
      },
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: isSuspend ? "SUSPEND_WORKSPACE" : "ACTIVATE_WORKSPACE",
      targetType: "WORKSPACE",
      targetId: workspace.id,
      summary: isSuspend
        ? `Menangguhkan workspace "${workspace.name}" (${workspace.slug})`
        : `Mengaktifkan kembali workspace "${workspace.name}" (${workspace.slug})`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ workspace });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui workspace." }, { status: 500 });
  }
}
