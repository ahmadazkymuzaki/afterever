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

const VENDOR_TO_BUDGET_SLUG: Record<string, string> = {
  VENUE: "venue",
  CATERING: "catering",
  DECORATION: "dekorasi",
  WO: "wedding-organizer",
  PHOTOGRAPHY: "fotografi",
  VIDEOGRAPHY: "videografi",
  MUA: "makeup",
  ATTIRE: "busana",
  ENTERTAINMENT: "hiburan",
  MC: "hiburan",
  SOUVENIR: "souvenir",
  INVITATION: "undangan",
  TRANSPORTATION: "transportasi",
  OTHER: "lain-lain",
};

const patchSchema = z.object({
  status: z.enum(["PENDING", "PAID", "OVERDUE"]).optional(),
  amount: z.coerce.number().int().min(1).optional(),
  syncToBudget: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const { paymentId } = await context.params;

    const existing = await prisma.vendorPayment.findFirst({
      where: { id: paymentId, workspaceId: workspace.id },
      include: { vendor: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Pembayaran tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const categorySlug =
      VENDOR_TO_BUDGET_SLUG[existing.vendor.category] ?? "lain-lain";

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.vendorPayment.update({
        where: { id: existing.id },
        data: {
          ...(d.status !== undefined
            ? {
                status: d.status,
                paidAt: d.status === "PAID" ? existing.paidAt ?? new Date() : null,
              }
            : {}),
          ...(d.amount !== undefined ? { amount: d.amount } : {}),
          ...(d.syncToBudget !== undefined ? { syncToBudget: d.syncToBudget } : {}),
        },
      });

      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "VENDOR",
        sourceItemId: next.id,
        categorySlug,
        title: `${existing.vendor.name} — ${next.title}`,
        amount: next.amount,
        transactionDate: next.paidAt ?? new Date(),
        paymentType: next.paymentType === "FINAL" ? "FULL" : (next.paymentType as "DP" | "INSTALLMENT"),
        paymentStatus: "PAID",
        vendorId: existing.vendorId,
        enabled: next.syncToBudget && next.status === "PAID",
      });

      return next;
    });

    return NextResponse.json({ payment: updated });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui pembayaran." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const { paymentId } = await context.params;
    const existing = await prisma.vendorPayment.findFirst({
      where: { id: paymentId, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Pembayaran tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await removeModuleTransaction(tx, workspace.id, "VENDOR", existing.id);
      await tx.vendorPayment.delete({ where: { id: existing.id } });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus pembayaran." }, { status: 500 });
  }
}
