import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { SeatingClient } from "@/components/app/seating-client";
import { UpgradeGate } from "@/components/app/upgrade-gate";

export default async function SeatingPage() {
  const { workspace } = await requireWorkspacePage();
  const entitlements = await getWorkspaceEntitlements(workspace.id);

  const [tables, guests] = await Promise.all([
    prisma.seatingTable.findMany({
      where: { workspaceId: workspace.id },
      include: {
        assignments: {
          include: {
            guest: {
              select: {
                id: true,
                name: true,
                category: true,
                rsvpStatus: true,
                invitedCount: true,
                attendingCount: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.guest.findMany({
      where: { workspaceId: workspace.id },
      select: {
        id: true,
        name: true,
        category: true,
        rsvpStatus: true,
        invitedCount: true,
        attendingCount: true,
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Denah Tempat Duduk (Seating Planner)"
        description="Buat meja akad & resepsi, atur kapasitas kursi, dan tempatkan tamu secara drag-and-drop."
      />
      {!entitlements.features.seating ? (
        <UpgradeGate
          featureName="Denah Tempat Duduk (Seating Planner)"
          description="Kelola pembagian meja keluarga, VIP, dan sahabat dengan proteksi kapasitas kursi otomatis."
          currentPlanName={entitlements.plan.name}
          isExpired={entitlements.isExpired}
          preservedCount={tables.length}
          preservedLabel="meja tersimpan"
        />
      ) : (
        <SeatingClient initialTables={tables} guests={guests} />
      )}
    </div>
  );
}
