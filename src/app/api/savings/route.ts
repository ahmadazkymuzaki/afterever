import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSavingsSchema = z.object({
  targetAmount: z.coerce.number().int().min(0).max(100_000_000_000),
  monthlyTarget: z.coerce.number().int().min(0).max(10_000_000_000),
  weeklyTarget: z.coerce.number().int().min(0).max(10_000_000_000).optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [goal, contributions] = await Promise.all([
      prisma.savingsGoal.findUnique({ where: { workspaceId: workspace.id } }),
      prisma.savingsContribution.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { contributedAt: "desc" },
      }),
    ]);
    return NextResponse.json({ goal, contributions });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat tabungan." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = patchSavingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Target tabungan tidak valid." }, { status: 400 });
    }

    const goal = await prisma.savingsGoal.upsert({
      where: { workspaceId: workspace.id },
      update: {
        targetAmount: parsed.data.targetAmount,
        monthlyTarget: parsed.data.monthlyTarget,
        weeklyTarget:
          parsed.data.weeklyTarget ?? Math.round(parsed.data.monthlyTarget / 4),
      },
      create: {
        workspaceId: workspace.id,
        targetAmount: parsed.data.targetAmount,
        monthlyTarget: parsed.data.monthlyTarget,
        weeklyTarget:
          parsed.data.weeklyTarget ?? Math.round(parsed.data.monthlyTarget / 4),
      },
    });

    return NextResponse.json({ goal });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui target tabungan." }, { status: 500 });
  }
}
