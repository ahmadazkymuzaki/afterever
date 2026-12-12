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
  category: z
    .enum(["CASH", "GOLD", "JEWELRY", "RELIGIOUS", "PRAYER", "CUSTOM"])
    .optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  cashAmount: z.coerce.number().int().min(0).nullable().optional(),
  goldWeightGrams: z.coerce.number().min(0).nullable().optional(),
  estimatedPrice: z.coerce.number().int().min(0).optional(),
  actualPrice: z.coerce.number().int().min(0).optional(),
  purchaseDate: z.string().nullable().optional(),
  purchaseStatus: z.enum(["PLANNED", "PURCHASED"]).optional(),
  preparationStatus: z.enum(["NOT_STARTED", "IN_PROGRESS", "READY"]).optional(),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL foto tidak valid.",
    })
    .nullable()
    .optional(),
  syncToBudget: z.boolean().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_MAHAR);
    const { id } = await context.params;
    const existing = await prisma.dowryItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item mahar tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data mahar tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.dowryItem.update({
        where: { id: existing.id },
        data: {
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.category !== undefined ? { category: d.category } : {}),
          ...(d.description !== undefined ? { description: d.description || null } : {}),
          ...(d.cashAmount !== undefined ? { cashAmount: d.cashAmount } : {}),
          ...(d.goldWeightGrams !== undefined ? { goldWeightGrams: d.goldWeightGrams } : {}),
          ...(d.estimatedPrice !== undefined ? { estimatedPrice: d.estimatedPrice } : {}),
          ...(d.actualPrice !== undefined ? { actualPrice: d.actualPrice } : {}),
          ...(d.purchaseDate !== undefined
            ? { purchaseDate: d.purchaseDate ? new Date(d.purchaseDate) : null }
            : {}),
          ...(d.purchaseStatus !== undefined ? { purchaseStatus: d.purchaseStatus } : {}),
          ...(d.preparationStatus !== undefined
            ? { preparationStatus: d.preparationStatus }
            : {}),
          ...(d.photoUrl !== undefined ? { photoUrl: d.photoUrl || null } : {}),
          ...(d.syncToBudget !== undefined ? { syncToBudget: d.syncToBudget } : {}),
          ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
        },
      });

      const amountToSync = next.actualPrice > 0 ? next.actualPrice : next.estimatedPrice;
      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "MAHAR",
        sourceItemId: next.id,
        categorySlug: "mahar",
        title: `Mahar: ${next.name}`,
        amount: amountToSync,
        transactionDate: next.purchaseDate ?? new Date(),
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
    return NextResponse.json({ error: "Gagal memperbarui mahar." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_MAHAR);
    const { id } = await context.params;
    const existing = await prisma.dowryItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item mahar tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await removeModuleTransaction(tx, workspace.id, "MAHAR", existing.id);
      await tx.dowryItem.delete({ where: { id: existing.id } });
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
    return NextResponse.json({ error: "Gagal menghapus mahar." }, { status: 500 });
  }
}
