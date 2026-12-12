import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { AdminWorkspacesClient } from "@/components/admin/admin-workspaces-client";

export const dynamic = "force-dynamic";

export default async function AdminWorkspacesPage() {
  const workspaces = await prisma.weddingWorkspace.findMany({
    include: {
      members: {
        include: { user: { select: { email: true } } },
      },
      subscriptions: {
        where: { isCurrent: true },
        include: { plan: { select: { name: true } } },
      },
      _count: { select: { guests: true, storedFiles: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return (
    <div>
      <PageHeader
        title="Manajemen Workspace Pasangan"
        description="Pantau ruang kerja pelanggan, kapasitas tamu/file, dan status aktif/tangguhkan."
      />
      <AdminWorkspacesClient
        initialWorkspaces={workspaces.map((w) => {
          const owner = w.members.find((m) => m.role === "OWNER");
          const currentSub = w.subscriptions[0];
          return {
            id: w.id,
            name: w.name,
            slug: w.slug,
            status: w.status,
            createdAt: w.createdAt.toISOString(),
            ownerEmail: owner?.user.email ?? w.members[0]?.user.email ?? null,
            memberCount: w.members.length,
            guestCount: w._count.guests,
            fileCount: w._count.storedFiles,
            planName: currentSub?.plan.name ?? "Gratis",
            subscriptionStatus: currentSub?.status ?? "ACTIVE",
          };
        })}
      />
    </div>
  );
}
