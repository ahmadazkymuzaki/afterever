import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, logActivity } from "@/lib/workspace-defaults";

const schema = z.object({
  contributor: z.string().trim().min(1, "Nama penyetor wajib diisi.").max(100),
  amount: z.coerce.number().int().min(1, "Nominal setoran harus lebih dari 0."),
  contributedAt: z.string().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data setoran tidak valid." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const goal = await tx.savingsGoal.upsert({
        where: { workspaceId: workspace.id },
        update: {},
        create: { workspaceId: workspace.id },
      });

      const contribution = await tx.savingsContribution.create({
        data: {
          workspaceId: workspace.id,
          savingsGoalId: goal.id,
          userId: user.id,
          contributor: parsed.data.contributor,
          amount: parsed.data.amount,
          contributedAt: parsed.data.contributedAt
            ? new Date(parsed.data.contributedAt)
            : new Date(),
          notes: parsed.data.notes || null,
        },
      });

      const agg = await tx.savingsContribution.aggregate({
        where: { savingsGoalId: goal.id },
        _sum: { amount: true },
      });

      const updatedGoal = await tx.savingsGoal.update({
        where: { id: goal.id },
        data: { currentAmount: agg._sum.amount ?? 0 },
      });

      return { contribution, goal: updatedGoal };
    });

    await logActivity(
      workspace.id,
      user.id,
      "PAYMENT",
      "SAVINGS",
      result.contribution.id,
      `${parsed.data.contributor} menabung Rp ${parsed.data.amount.toLocaleString("id-ID")}`
    );

    if (
      result.goal.targetAmount > 0 &&
      result.goal.currentAmount >= result.goal.targetAmount
    ) {
      await createNotification({
        workspaceId: workspace.id,
        type: "SAVINGS_MILESTONE",
        title: "Target Tabungan Tercapai!",
        message: "Selamat! Tabungan pernikahan Anda berdua telah mencapai 100% dari target.",
        linkUrl: "/app/savings",
      });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal mencatat setoran." }, { status: 500 });
  }
}
