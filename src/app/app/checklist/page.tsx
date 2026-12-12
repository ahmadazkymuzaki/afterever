import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { ChecklistClient } from "@/components/app/checklist-client";

export default async function ChecklistPage() {
  const { workspace, weddingProfile } = await requireWorkspacePage();

  const [tasks, categories] = await Promise.all([
    prisma.task.findMany({
      where: { workspaceId: workspace.id },
      include: { category: true },
      orderBy: [{ status: "asc" }, { sortOrder: "asc" }, { dueDate: "asc" }],
    }),
    prisma.taskCategory.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Checklist Pernikahan"
        description="Kelola seluruh tugas persiapan pernikahan dalam tampilan Daftar, Kanban drag-and-drop, atau Kalender."
      />
      <ChecklistClient
        initialTasks={tasks.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          categoryId: t.categoryId,
          category: t.category
            ? { id: t.category.id, name: t.category.name, slug: t.category.slug }
            : null,
          priority: t.priority,
          status: t.status,
          dueDate: t.dueDate?.toISOString() ?? null,
          assignedLabel: t.assignedLabel,
          notes: t.notes,
        }))}
        initialCategories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
        }))}
        partner1Name={weddingProfile?.partner1Name ?? "Mempelai 1"}
        partner2Name={weddingProfile?.partner2Name ?? "Mempelai 2"}
      />
    </div>
  );
}
