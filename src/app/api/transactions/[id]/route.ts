import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  budgetCategoryId: z.string().nullable().optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  paymentType: z.enum(["DP", "INSTALLMENT", "FULL", "REFUND"]).optional(),
  paymentStatus: z.enum(["PAID", "PENDING", "OVERDUE"]).optional(),
  amount: z.coerce.number().int().min(1).optional(),
  transactionDate: z.string().optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.transaction.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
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

    const transaction = await prisma.transaction.update({
      where: { id: existing.id },
      data: {
        ...(d.title !== undefined ? { title: d.title } : {}),
        ...(d.budgetCategoryId !== undefined
          ? { budgetCategoryId: d.budgetCategoryId || null }
          : {}),
        ...(d.type !== undefined ? { type: d.type } : {}),
        ...(d.paymentType !== undefined ? { paymentType: d.paymentType } : {}),
        ...(d.paymentStatus !== undefined ? { paymentStatus: d.paymentStatus } : {}),
        ...(d.amount !== undefined ? { amount: d.amount } : {}),
        ...(d.transactionDate !== undefined
          ? { transactionDate: new Date(d.transactionDate) }
          : {}),
        ...(d.dueDate !== undefined
          ? { dueDate: d.dueDate ? new Date(d.dueDate) : null }
          : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
      include: { budgetCategory: true },
    });

    return NextResponse.json({ transaction });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui transaksi." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.transaction.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    await prisma.transaction.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus transaksi." }, { status: 500 });
  }
}
