import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { SeserahanClient } from "@/components/app/seserahan-client";
import { UpgradeGate } from "@/components/app/upgrade-gate";

export default async function SeserahanPage() {
  const { workspace } = await requireWorkspacePage();
  const entitlements = await getWorkspaceEntitlements(workspace.id);

  const [categories, items] = await Promise.all([
    prisma.hantaranCategory.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.hantaranItem.findMany({
      where: { workspaceId: workspace.id },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Manajemen Seserahan / Hantaran"
        description="Catat belanja seserahan per kategori, kelengkapan box, status pengemasan, serta ekspor daftar."
      />
      {!entitlements.features.seserahan ? (
        <UpgradeGate
          featureName="Manajemen Seserahan / Hantaran"
          description="Kelola daftar belanja hantaran per kategori, status pembelian, status pengemasan box, dan sinkronisasi anggaran."
          currentPlanName={entitlements.plan.name}
          isExpired={entitlements.isExpired}
          preservedCount={items.length}
          preservedLabel="item seserahan"
        />
      ) : (
        <SeserahanClient
          initialCategories={categories.map((c) => ({ id: c.id, name: c.name }))}
          initialItems={items.map((i) => ({
            id: i.id,
            categoryId: i.categoryId,
            category: i.category,
            name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            estimatedPrice: i.estimatedPrice,
            actualPrice: i.actualPrice,
            photoUrl: i.photoUrl,
            purchaseStatus: i.purchaseStatus,
            packagingStatus: i.packagingStatus,
            syncToBudget: i.syncToBudget,
            notes: i.notes,
          }))}
        />
      )}
    </div>
  );
}
