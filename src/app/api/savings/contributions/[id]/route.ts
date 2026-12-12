import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;

    const existing = await prisma.savingsContribution.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Setoran tidak ditemukan." }, { status: 404 });
    }

    const updatedGoal = await prisma.$transaction(async (tx) => {
      await tx.savingsContribution.delete({ where: { id: existing.id } });
      const agg = await tx.savingsContribution.aggregate({
        where: { savingsGoalId: existing.savingsGoalId },
        _sum: { amount: true },
      });
      return tx.savingsGoal.update({
        where: { id: existing.savingsGoalId },
        data: { currentAmount: agg._sum.amount ?? 0 },
      });
    });

    return NextResponse.json({ goal: updatedGoal });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus setoran." }, { status: 500 });
  }
}
