import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFileByUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const patchSchema = z.object({
  ownerLabel: z.enum(["PARTNER_1", "PARTNER_2", "COUPLE"]).optional(),
  material: z.string().trim().min(1).max(120).optional(),
  metalType: z.string().trim().min(1).max(120).optional(),
  designName: z.string().trim().max(150).nullable().optional(),
  ringSize: z.string().trim().max(60).nullable().optional(),
  engravingText: z.string().trim().max(100).nullable().optional(),
  vendorName: z.string().trim().max(120).nullable().optional(),
  estimatedPrice: z.coerce.number().int().min(0).optional(),
  actualPrice: z.coerce.number().int().min(0).optional(),
  purchaseStatus: z.enum(["PLANNED", "ORDERED", "PAID"]).optional(),
  deliveryStatus: z
    .enum(["NOT_ORDERED", "IN_PRODUCTION", "READY", "DELIVERED"])
    .optional(),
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
    const existing = await prisma.weddingRing.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cincin tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const ring = await prisma.weddingRing.update({
      where: { id: existing.id },
      data: {
        ...(d.ownerLabel !== undefined ? { ownerLabel: d.ownerLabel } : {}),
        ...(d.material !== undefined ? { material: d.material } : {}),
        ...(d.metalType !== undefined ? { metalType: d.metalType } : {}),
        ...(d.designName !== undefined ? { designName: d.designName || null } : {}),
        ...(d.ringSize !== undefined ? { ringSize: d.ringSize || null } : {}),
        ...(d.engravingText !== undefined ? { engravingText: d.engravingText || null } : {}),
        ...(d.vendorName !== undefined ? { vendorName: d.vendorName || null } : {}),
        ...(d.estimatedPrice !== undefined ? { estimatedPrice: d.estimatedPrice } : {}),
        ...(d.actualPrice !== undefined ? { actualPrice: d.actualPrice } : {}),
        ...(d.purchaseStatus !== undefined ? { purchaseStatus: d.purchaseStatus } : {}),
        ...(d.deliveryStatus !== undefined ? { deliveryStatus: d.deliveryStatus } : {}),
        ...(d.photoUrl !== undefined ? { photoUrl: d.photoUrl || null } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
    });

    if (
      d.photoUrl !== undefined &&
      existing.photoUrl &&
      existing.photoUrl !== (d.photoUrl || null)
    ) {
      await deleteStoredFileByUrl(workspace.id, existing.photoUrl);
    }

    return NextResponse.json({ ring });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui cincin." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.weddingRing.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cincin tidak ditemukan." }, { status: 404 });
    }

    await prisma.weddingRing.delete({ where: { id: existing.id } });
    await deleteStoredFileByUrl(workspace.id, existing.photoUrl);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus cincin." }, { status: 500 });
  }
}
