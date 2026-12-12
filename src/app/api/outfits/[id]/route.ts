import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFileByUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const patchSchema = z.object({
  personRole: z
    .enum(["BRIDE", "GROOM", "FAMILY", "BRIDESMAID", "GROOMSMAN"])
    .optional(),
  wearerName: z.string().trim().max(120).nullable().optional(),
  attireStyle: z.enum(["TRADITIONAL", "MODERN"]).optional(),
  name: z.string().trim().min(1).max(150).optional(),
  size: z.string().trim().max(40).nullable().optional(),
  tailorName: z.string().trim().max(120).nullable().optional(),
  tailorPhone: z.string().trim().max(30).nullable().optional(),
  estimatedPrice: z.coerce.number().int().min(0).optional(),
  actualPrice: z.coerce.number().int().min(0).optional(),
  paymentStatus: z.enum(["UNPAID", "DP", "PAID"]).optional(),
  deliveryStatus: z.enum(["DESIGNING", "FITTING", "READY", "DELIVERED"]).optional(),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL foto tidak valid.",
    })
    .nullable()
    .optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.outfitItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Busana tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const outfit = await prisma.outfitItem.update({
      where: { id: existing.id },
      data: {
        ...(d.personRole !== undefined ? { personRole: d.personRole } : {}),
        ...(d.wearerName !== undefined ? { wearerName: d.wearerName || null } : {}),
        ...(d.attireStyle !== undefined ? { attireStyle: d.attireStyle } : {}),
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.size !== undefined ? { size: d.size || null } : {}),
        ...(d.tailorName !== undefined ? { tailorName: d.tailorName || null } : {}),
        ...(d.tailorPhone !== undefined ? { tailorPhone: d.tailorPhone || null } : {}),
        ...(d.estimatedPrice !== undefined ? { estimatedPrice: d.estimatedPrice } : {}),
        ...(d.actualPrice !== undefined ? { actualPrice: d.actualPrice } : {}),
        ...(d.paymentStatus !== undefined ? { paymentStatus: d.paymentStatus } : {}),
        ...(d.deliveryStatus !== undefined ? { deliveryStatus: d.deliveryStatus } : {}),
        ...(d.photoUrl !== undefined ? { photoUrl: d.photoUrl || null } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
      include: { schedules: { orderBy: { scheduledAt: "asc" } } },
    });

    if (
      d.photoUrl !== undefined &&
      existing.photoUrl &&
      existing.photoUrl !== (d.photoUrl || null)
    ) {
      await deleteStoredFileByUrl(workspace.id, existing.photoUrl);
    }

    return NextResponse.json({ outfit });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui busana." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.outfitItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Busana tidak ditemukan." }, { status: 404 });
    }

    await prisma.outfitItem.delete({ where: { id: existing.id } });
    await deleteStoredFileByUrl(workspace.id, existing.photoUrl);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus busana." }, { status: 500 });
  }
}
