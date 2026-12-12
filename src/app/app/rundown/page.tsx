import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { RundownClient } from "@/components/app/rundown-client";

export default async function RundownPage() {
  const { workspace, weddingProfile } = await requireWorkspacePage();

  const items = await prisma.rundownItem.findMany({
    where: { workspaceId: workspace.id },
    orderBy: [{ startTime: "asc" }, { sortOrder: "asc" }],
  });

  const coupleLabel = weddingProfile
    ? `${weddingProfile.partner1Name} & ${weddingProfile.partner2Name}`
    : workspace.name;

  return (
    <div>
      <PageHeader
        title="Rundown Hari-H Pernikahan"
        description="Susun jadwal rinci dari persiapan, akad nikah, prosesi adat, hingga resepsi dan ekspor ke PDF siap cetak."
      />
      <RundownClient initialItems={items} coupleLabel={coupleLabel} />
    </div>
  );
}
