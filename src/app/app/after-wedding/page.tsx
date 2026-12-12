import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { AfterWeddingClient } from "@/components/app/after-wedding-client";

export default async function AfterWeddingPage() {
  const { workspace, weddingProfile } = await requireWorkspacePage();

  const [
    budget,
    categories,
    transactions,
    savingsGoal,
    tasks,
    guests,
    vendors,
    photos,
  ] = await Promise.all([
    prisma.budget.findUnique({ where: { workspaceId: workspace.id } }),
    prisma.budgetCategory.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.transaction.findMany({
      where: { workspaceId: workspace.id, type: "EXPENSE" },
    }),
    prisma.savingsGoal.findUnique({ where: { workspaceId: workspace.id } }),
    prisma.task.findMany({ where: { workspaceId: workspace.id } }),
    prisma.guest.findMany({ where: { workspaceId: workspace.id } }),
    prisma.vendor.findMany({
      where: { workspaceId: workspace.id },
      include: { payments: true },
    }),
    prisma.galleryPhoto.findMany({
      where: { workspaceId: workspace.id, mediaType: "IMAGE" },
      take: 8,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const actualByCat = new Map<string, number>();
  for (const tx of transactions) {
    if (!tx.budgetCategoryId) continue;
    actualByCat.set(
      tx.budgetCategoryId,
      (actualByCat.get(tx.budgetCategoryId) ?? 0) + tx.amount
    );
  }

  const coupleLabel = weddingProfile
    ? `${weddingProfile.partner1Name} & ${weddingProfile.partner2Name}`
    : workspace.name;

  return (
    <div>
      <PageHeader
        title="Arsip Pasca-Nikah"
        description="Ringkasan akhir pernikahan, laporan realisasi anggaran, arsip vendor, statistik tamu, ucapan terima kasih, dan ekspor rekaman."
      />
      <AfterWeddingClient
        summary={{
          coupleLabel,
          weddingDate: weddingProfile?.weddingDate?.toISOString() ?? null,
          venueName: weddingProfile?.venueName ?? null,
          isArchived: weddingProfile?.isArchived ?? false,
          thankYouTemplate:
            weddingProfile?.thankYouTemplate ??
            `Terima kasih sebesar-besarnya atas doa restu, kehadiran, serta tanda kasih Bapak/Ibu/Sahabat di hari pernikahan kami, ${coupleLabel}.`,
          totalBudget: budget?.totalBudget ?? 0,
          actualExpense: transactions.reduce((s, t) => s + t.amount, 0),
          totalSavings: savingsGoal?.currentAmount ?? 0,
          completedTasks: tasks.filter((t) => t.status === "DONE").length,
          totalTasks: tasks.length,
          totalGuests: guests.length,
          attendingGuests: guests.filter((g) => g.rsvpStatus === "ATTENDING").length,
          checkedInGuests: guests.filter((g) => g.checkedIn).length,
          vendors: vendors.map((v) => ({
            name: v.name,
            category: v.category,
            status: v.bookingStatus,
            paidAmount: v.payments
              .filter((p) => p.status === "PAID")
              .reduce((s, p) => s + p.amount, 0),
          })),
          categoryExpenses: categories.map((c) => ({
            name: c.name,
            planned: c.plannedAmount,
            actual: actualByCat.get(c.id) ?? 0,
          })),
          photos: photos.map((p) => ({
            id: p.id,
            url: p.url,
            caption: p.caption,
          })),
        }}
      />
    </div>
  );
}
