import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { NotesClient } from "@/components/app/notes-client";

export default async function NotesPage() {
  const { workspace } = await requireWorkspacePage();

  const [notes, activities] = await Promise.all([
    prisma.note.findMany({
      where: { workspaceId: workspace.id },
      include: { author: { select: { name: true } } },
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    }),
    prisma.activityLog.findMany({
      where: { workspaceId: workspace.id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Catatan & Riwayat Aktivitas"
        description="Simpan catatan diskusi keluarga, keputusan penting, dan pantau perubahan yang dilakukan pasangan."
      />
      <NotesClient
        initialNotes={notes.map((n) => ({
          id: n.id,
          title: n.title,
          content: n.content,
          category: n.category,
          isPinned: n.isPinned,
          updatedAt: n.updatedAt.toISOString(),
          author: n.author,
        }))}
        activities={activities.map((a) => ({
          id: a.id,
          action: a.action,
          summary: a.summary,
          createdAt: a.createdAt.toISOString(),
          user: a.user,
        }))}
      />
    </div>
  );
}
