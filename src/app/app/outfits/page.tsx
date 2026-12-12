import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { OutfitsClient } from "@/components/app/outfits-client";

export default async function OutfitsPage() {
  const { workspace } = await requireWorkspacePage();

  const outfits = await prisma.outfitItem.findMany({
    where: { workspaceId: workspace.id },
    include: { schedules: { orderBy: { scheduledAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Busana Pengantin & Fitting"
        description="Kelola busana akad, resepsi, keluarga, bridesmaid/groomsman lengkap dengan ukuran dan jadwal fitting."
      />
      <OutfitsClient
        initialOutfits={outfits.map((o) => ({
          id: o.id,
          personRole: o.personRole,
          wearerName: o.wearerName,
          attireStyle: o.attireStyle,
          name: o.name,
          size: o.size,
          tailorName: o.tailorName,
          tailorPhone: o.tailorPhone,
          estimatedPrice: o.estimatedPrice,
          actualPrice: o.actualPrice,
          paymentStatus: o.paymentStatus,
          deliveryStatus: o.deliveryStatus,
          photoUrl: o.photoUrl,
          notes: o.notes,
          schedules: o.schedules.map((s) => ({
            id: s.id,
            title: s.title,
            scheduledAt: s.scheduledAt.toISOString(),
            location: s.location,
          })),
        }))}
      />
    </div>
  );
}
