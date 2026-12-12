import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { BudgetClient } from "@/components/app/budget-client";

export default async function BudgetPage() {
  const { workspace, weddingProfile } = await requireWorkspacePage();

  const [budget, categories, transactions] = await Promise.all([
    prisma.budget.findUnique({ where: { workspaceId: workspace.id } }),
    prisma.budgetCategory.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.transaction.findMany({
      where: { workspaceId: workspace.id },
      include: { budgetCategory: { select: { id: true, name: true } } },
      orderBy: { transactionDate: "desc" },
    }),
  ]);

  const coupleLabel = weddingProfile
    ? `${weddingProfile.partner1Name} & ${weddingProfile.partner2Name}`
    : workspace.name;

  return (
    <div>
      <PageHeader
        title="Anggaran Pernikahan (IDR)"
        description="Atur batas anggaran total, alokasi 18 kategori, DP, cicilan, dan ekspor laporan keuangan."
      />
      <BudgetClient
        initialTotalBudget={budget?.totalBudget ?? 0}
        initialNotes={budget?.notes ?? ""}
        initialCategories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          plannedAmount: c.plannedAmount,
        }))}
        initialTransactions={transactions.map((t) => ({
          id: t.id,
          budgetCategoryId: t.budgetCategoryId,
          budgetCategory: t.budgetCategory,
          type: t.type,
          paymentType: t.paymentType,
          paymentStatus: t.paymentStatus,
          title: t.title,
          amount: t.amount,
          transactionDate: t.transactionDate.toISOString(),
          dueDate: t.dueDate?.toISOString() ?? null,
          sourceModule: t.sourceModule,
          notes: t.notes,
        }))}
        coupleLabel={coupleLabel}
      />
    </div>
  );
}
