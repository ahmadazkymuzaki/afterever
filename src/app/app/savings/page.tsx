import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { SavingsClient } from "@/components/app/savings-client";

export default async function SavingsPage() {
  const { workspace, weddingProfile } = await requireWorkspacePage();

  const [goal, contributions] = await Promise.all([
    prisma.savingsGoal.findUnique({ where: { workspaceId: workspace.id } }),
    prisma.savingsContribution.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { contributedAt: "desc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Tabungan Pernikahan Berdua"
        description="Pantau target tabungan, rekomendasi setoran bulanan/mingguan, serta kontribusi masing-masing pasangan."
      />
      <SavingsClient
        initialGoal={{
          targetAmount: goal?.targetAmount ?? 0,
          currentAmount: goal?.currentAmount ?? 0,
          monthlyTarget: goal?.monthlyTarget ?? 0,
          weeklyTarget: goal?.weeklyTarget ?? 0,
        }}
        initialContributions={contributions.map((c) => ({
          id: c.id,
          contributor: c.contributor,
          amount: c.amount,
          contributedAt: c.contributedAt.toISOString(),
          notes: c.notes,
        }))}
        partner1Name={weddingProfile?.partner1Name ?? "Mempelai 1"}
        partner2Name={weddingProfile?.partner2Name ?? "Mempelai 2"}
        weddingDate={weddingProfile?.weddingDate?.toISOString() ?? null}
      />
    </div>
  );
}
