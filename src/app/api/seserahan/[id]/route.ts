import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireFeature,
} from "@/lib/entitlements";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { prisma } from "@/lib/prisma";
import { removeModuleTransaction, syncModuleTransaction } from "@/lib/finance-sync";
import { deleteStoredFileByUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  categoryId: z.string().nullable().optional(),
  quantity: z.coerce.number().int().min(1).optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  estimatedPrice: z.coerce.number().int().min(0).optional(),
  actualPrice: z.coerce.number().int().min(0).optional(),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL foto tidak valid.",
    })
    .nullable()
    .optional(),
  purchaseStatus: z.enum(["PLANNED", "PURCHASED"]).optional(),
  packagingStatus: z.enum(["UNPACKAGED", "IN_PACKAGING", "PACKAGED"]).optional(),
  syncToBudget: z.boolean().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SESERAHAN);
    const { id } = await context.params;
    const existing = await prisma.hantaranItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item seserahan tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data seserahan tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    if (d.categoryId) {
      const cat = await prisma.hantaranCategory.findFirst({
        where: { id: d.categoryId, workspaceId: workspace.id },
      });
      if (!cat) {
        return NextResponse.json(
          { error: "Kategori seserahan tidak ditemukan." },
          { status: 404 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.hantaranItem.update({
        where: { id: existing.id },
        data: {
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.categoryId !== undefined ? { categoryId: d.categoryId || null } : {}),
          ...(d.quantity !== undefined ? { quantity: d.quantity } : {}),
          ...(d.unit !== undefined ? { unit: d.unit } : {}),
          ...(d.estimatedPrice !== undefined ? { estimatedPrice: d.estimatedPrice } : {}),
          ...(d.actualPrice !== undefined ? { actualPrice: d.actualPrice } : {}),
          ...(d.photoUrl !== undefined ? { photoUrl: d.photoUrl || null } : {}),
          ...(d.purchaseStatus !== undefined ? { purchaseStatus: d.purchaseStatus } : {}),
          ...(d.packagingStatus !== undefined ? { packagingStatus: d.packagingStatus } : {}),
          ...(d.syncToBudget !== undefined ? { syncToBudget: d.syncToBudget } : {}),
          ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
        },
        include: { category: true },
      });

      const amountToSync = next.actualPrice > 0 ? next.actualPrice : next.estimatedPrice;
      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "SESERAHAN",
        sourceItemId: next.id,
        categorySlug: "seserahan",
        title: `Seserahan: ${next.name}`,
        amount: amountToSync,
        enabled: next.syncToBudget && next.purchaseStatus === "PURCHASED",
      });

      return next;
    });

    if (
      d.photoUrl !== undefined &&
      existing.photoUrl &&
      existing.photoUrl !== (d.photoUrl || null)
    ) {
      await deleteStoredFileByUrl(workspace.id, existing.photoUrl);
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui seserahan." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SESERAHAN);
    const { id } = await context.params;
    const existing = await prisma.hantaranItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item seserahan tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await removeModuleTransaction(tx, workspace.id, "SESERAHAN", existing.id);
      await tx.hantaranItem.delete({ where: { id: existing.id } });
    });
    await deleteStoredFileByUrl(workspace.id, existing.photoUrl);

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus seserahan." }, { status: 500 });
  }
}
