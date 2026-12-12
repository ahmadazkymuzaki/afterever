import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const txSchema = z.object({
  title: z.string().trim().min(1, "Judul transaksi wajib diisi.").max(200),
  budgetCategoryId: z.string().nullable().optional(),
  type: z.enum(["INCOME", "EXPENSE"]).default("EXPENSE"),
  paymentType: z.enum(["DP", "INSTALLMENT", "FULL", "REFUND"]).default("FULL"),
  paymentStatus: z.enum(["PAID", "PENDING", "OVERDUE"]).default("PAID"),
  amount: z.coerce.number().int().min(1, "Nominal harus lebih dari 0."),
  transactionDate: z.string().optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const transactions = await prisma.transaction.findMany({
      where: { workspaceId: workspace.id },
      include: { budgetCategory: true },
      orderBy: { transactionDate: "desc" },
    });
    return NextResponse.json({ transactions });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat transaksi." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = txSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.budgetCategoryId) {
      const cat = await prisma.budgetCategory.findFirst({
        where: { id: d.budgetCategoryId, workspaceId: workspace.id },
      });
      if (!cat) {
        return NextResponse.json(
          { error: "Kategori anggaran tidak valid." },
          { status: 404 }
        );
      }
    }

    const transaction = await prisma.transaction.create({
      data: {
        workspaceId: workspace.id,
        budgetCategoryId: d.budgetCategoryId || null,
        type: d.type,
        paymentType: d.paymentType,
        paymentStatus: d.paymentStatus,
        title: d.title,
        amount: d.amount,
        transactionDate: d.transactionDate ? new Date(d.transactionDate) : new Date(),
        dueDate: d.dueDate ? new Date(d.dueDate) : null,
        notes: d.notes || null,
      },
      include: { budgetCategory: true },
    });

    await logActivity(
      workspace.id,
      user.id,
      "PAYMENT",
      "TRANSACTION",
      transaction.id,
      `Mencatat ${d.type === "INCOME" ? "pemasukan" : "pengeluaran"} "${transaction.title}" sebesar Rp ${transaction.amount.toLocaleString("id-ID")}`
    );

    return NextResponse.json({ transaction }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal mencatat transaksi." }, { status: 500 });
  }
}
