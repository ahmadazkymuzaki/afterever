import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const patchBudgetSchema = z.object({
  totalBudget: z.coerce.number().int().min(0).max(100_000_000_000),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [budget, categories, transactions] = await Promise.all([
      prisma.budget.findUnique({ where: { workspaceId: workspace.id } }),
      prisma.budgetCategory.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.transaction.findMany({
        where: { workspaceId: workspace.id },
        include: { budgetCategory: true },
        orderBy: { transactionDate: "desc" },
      }),
    ]);
    return NextResponse.json({ budget, categories, transactions });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat anggaran." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = patchBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Nominal anggaran tidak valid." },
        { status: 400 }
      );
    }

    const budget = await prisma.budget.upsert({
      where: { workspaceId: workspace.id },
      update: {
        totalBudget: parsed.data.totalBudget,
        notes: parsed.data.notes ?? null,
      },
      create: {
        workspaceId: workspace.id,
        totalBudget: parsed.data.totalBudget,
        notes: parsed.data.notes ?? null,
      },
    });

    await logActivity(
      workspace.id,
      user.id,
      "UPDATE",
      "BUDGET",
      budget.id,
      `Mengatur total anggaran menjadi Rp ${budget.totalBudget.toLocaleString("id-ID")}`
    );

    return NextResponse.json({ budget });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menyimpan anggaran." }, { status: 500 });
  }
}
