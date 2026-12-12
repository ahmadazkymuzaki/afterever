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
import { syncModuleTransaction } from "@/lib/finance-sync";
import { logActivity } from "@/lib/workspace-defaults";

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

const paymentSchema = z.object({
  title: z.string().trim().min(1, "Keterangan termin wajib diisi.").max(200),
  paymentType: z.enum(["DP", "INSTALLMENT", "FINAL"]).default("DP"),
  amount: z.coerce.number().int().min(1, "Nominal harus lebih dari 0."),
  dueDate: z.string().nullable().optional(),
  paidAt: z.string().nullable().optional(),
  status: z.enum(["PENDING", "PAID", "OVERDUE"]).default("PENDING"),
  syncToBudget: z.boolean().default(true),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const { id } = await context.params;

    const vendor = await prisma.vendor.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!vendor) {
      return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pembayaran tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const categorySlug = VENDOR_TO_BUDGET_SLUG[vendor.category] ?? "lain-lain";

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.vendorPayment.create({
        data: {
          workspaceId: workspace.id,
          vendorId: vendor.id,
          title: d.title,
          paymentType: d.paymentType,
          amount: d.amount,
          dueDate: d.dueDate ? new Date(d.dueDate) : null,
          paidAt: d.status === "PAID" ? (d.paidAt ? new Date(d.paidAt) : new Date()) : null,
          status: d.status,
          syncToBudget: d.syncToBudget,
          notes: d.notes || null,
        },
      });

      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "VENDOR",
        sourceItemId: created.id,
        categorySlug,
        title: `${vendor.name} — ${created.title}`,
        amount: created.amount,
        transactionDate: created.paidAt ?? new Date(),
        paymentType: created.paymentType === "FINAL" ? "FULL" : (created.paymentType as "DP" | "INSTALLMENT"),
        paymentStatus: "PAID",
        vendorId: vendor.id,
        enabled: created.syncToBudget && created.status === "PAID",
      });

      return created;
    });

    await logActivity(
      workspace.id,
      user.id,
      "PAYMENT",
      "VENDOR_PAYMENT",
      payment.id,
      `Mencatat termin "${payment.title}" untuk ${vendor.name}`
    );

    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah pembayaran." }, { status: 500 });
  }
}
