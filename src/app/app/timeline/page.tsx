import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { TimelineClient } from "@/components/app/timeline-client";

export default async function TimelinePage() {
  const { workspace } = await requireWorkspacePage();

  const [events, tasks, payments] = await Promise.all([
    prisma.weddingEvent.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { startAt: "asc" },
    }),
    prisma.task.findMany({
      where: { workspaceId: workspace.id, dueDate: { not: null } },
      select: { id: true, title: true, dueDate: true, status: true },
    }),
    prisma.vendorPayment.findMany({
      where: { workspaceId: workspace.id, dueDate: { not: null } },
      select: { id: true, title: true, dueDate: true, amount: true, status: true },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Timeline Pernikahan"
        description="Pantau urutan milestone penting, tenggat tugas, dan jatuh tempo pembayaran vendor."
      />
      <TimelineClient
        initialEvents={events.map((e) => ({
          id: e.id,
          title: e.title,
          description: e.description,
          eventType: e.eventType,
          startAt: e.startAt.toISOString(),
          location: e.location,
          assignedTo: e.assignedTo,
          status: e.status,
        }))}
        taskDeadlines={tasks
          .filter((t) => t.dueDate !== null)
          .map((t) => ({
            id: t.id,
            title: t.title,
            dueDate: t.dueDate!.toISOString(),
            status: t.status,
          }))}
        paymentDeadlines={payments
          .filter((p) => p.dueDate !== null)
          .map((p) => ({
            id: p.id,
            title: p.title,
            dueDate: p.dueDate!.toISOString(),
            amount: p.amount,
            status: p.status,
          }))}
      />
    </div>
  );
}
