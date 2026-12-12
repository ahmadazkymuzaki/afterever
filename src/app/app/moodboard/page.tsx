import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { MoodboardClient } from "@/components/app/moodboard-client";

export default async function MoodboardPage() {
  const { workspace } = await requireWorkspacePage();

  const items = await prisma.moodboardItem.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Wedding Moodboard"
        description="Kumpulkan referensi dekorasi, palet warna, busana, riasan, bunga, dan venue impian Anda berdua."
      />
      <MoodboardClient initialItems={items} />
    </div>
  );
}
