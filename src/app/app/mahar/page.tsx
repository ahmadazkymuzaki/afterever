import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { MaharClient } from "@/components/app/mahar-client";
import { UpgradeGate } from "@/components/app/upgrade-gate";

export default async function MaharPage() {
  const { workspace } = await requireWorkspacePage();
  const entitlements = await getWorkspaceEntitlements(workspace.id);

  const items = await prisma.dowryItem.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Manajemen Mahar / Mas Kawin"
        description="Kelola daftar mahar uang tunai, logam mulia, perhiasan, perlengkapan ibadah, foto referensi, dan sinkronisasi anggaran."
      />
      {!entitlements.features.mahar ? (
        <UpgradeGate
          featureName="Manajemen Mahar / Mas Kawin"
          description="Catat mahar emas, uang tunai, perhiasan, perlengkapan ibadah, foto bukti, dan sinkronisasi otomatis ke anggaran."
          currentPlanName={entitlements.plan.name}
          isExpired={entitlements.isExpired}
          preservedCount={items.length}
          preservedLabel="item mahar"
        />
      ) : (
        <MaharClient
          initialItems={items.map((i) => ({
            id: i.id,
            name: i.name,
            category: i.category,
            description: i.description,
            cashAmount: i.cashAmount,
            goldWeightGrams: i.goldWeightGrams,
            estimatedPrice: i.estimatedPrice,
            actualPrice: i.actualPrice,
            purchaseDate: i.purchaseDate?.toISOString() ?? null,
            purchaseStatus: i.purchaseStatus,
            preparationStatus: i.preparationStatus,
            photoUrl: i.photoUrl,
            syncToBudget: i.syncToBudget,
            notes: i.notes,
          }))}
        />
      )}
    </div>
  );
}
