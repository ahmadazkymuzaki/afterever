import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { CalendarClient } from "@/components/app/calendar-client";

export default async function CalendarPage() {
  const { workspace, weddingProfile } = await requireWorkspacePage();

  const [events, tasks, payments, fittings] = await Promise.all([
    prisma.weddingEvent.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { startAt: "asc" },
    }),
    prisma.task.findMany({
      where: { workspaceId: workspace.id, dueDate: { not: null } },
      select: { id: true, title: true, dueDate: true },
    }),
    prisma.vendorPayment.findMany({
      where: { workspaceId: workspace.id, dueDate: { not: null } },
      select: { id: true, title: true, dueDate: true },
    }),
    prisma.outfitSchedule.findMany({
      where: { workspaceId: workspace.id },
      select: { id: true, title: true, scheduledAt: true },
    }),
  ]);

  const extraEntries = [
    ...tasks
      .filter((t) => t.dueDate !== null)
      .map((t) => ({
        id: `t-${t.id}`,
        title: t.title,
        date: t.dueDate!.toISOString(),
        kind: "TASK" as const,
      })),
    ...payments
      .filter((p) => p.dueDate !== null)
      .map((p) => ({
        id: `p-${p.id}`,
        title: p.title,
        date: p.dueDate!.toISOString(),
        kind: "PAYMENT" as const,
      })),
    ...fittings.map((f) => ({
      id: `f-${f.id}`,
      title: f.title,
      date: f.scheduledAt.toISOString(),
      kind: "FITTING" as const,
    })),
  ];

  return (
    <div>
      <PageHeader
        title="Kalender Pernikahan"
        description="Tampilan bulanan dan mingguan untuk jadwal meeting vendor, fitting busana, dan tenggat pembayaran."
      />
      <CalendarClient
        initialEvents={events.map((e) => ({
          id: e.id,
          title: e.title,
          description: e.description,
          eventType: e.eventType,
          startAt: e.startAt.toISOString(),
          allDay: e.allDay,
          location: e.location,
          assignedTo: e.assignedTo,
          status: e.status,
          notes: e.notes,
        }))}
        extraEntries={extraEntries}
        partner1Name={weddingProfile?.partner1Name ?? "Mempelai 1"}
        partner2Name={weddingProfile?.partner2Name ?? "Mempelai 2"}
      />
    </div>
  );
}
