import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { RingsClient } from "@/components/app/rings-client";

export default async function RingsPage() {
  const { workspace } = await requireWorkspacePage();

  const rings = await prisma.weddingRing.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Cincin Nikah"
        description="Catat material, jenis logam, ukuran jari, teks ukiran, serta progres pembuatan cincin kawin Anda."
      />
      <RingsClient initialRings={rings} />
    </div>
  );
}
