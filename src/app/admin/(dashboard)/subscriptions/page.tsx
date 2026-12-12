import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { AdminSubscriptionsClient } from "@/components/admin/admin-subscriptions-client";

export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  const [subs, plans] = await Promise.all([
    prisma.subscription.findMany({
      where: { isCurrent: true },
      include: {
        workspace: {
          include: {
            members: {
              where: { role: "OWNER" },
              include: { user: { select: { email: true } } },
            },
          },
        },
        plan: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 150,
    }),
    prisma.subscriptionPlan.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Manajemen Langganan"
        description="Lihat status langganan seluruh pelanggan, perpanjang masa aktif, atau ubah paket secara manual."
      />
      <AdminSubscriptionsClient
        plans={plans}
        initialSubscriptions={subs.map((s) => ({
          id: s.id,
          workspaceName: s.workspace.name,
          ownerEmail: s.workspace.members[0]?.user.email ?? null,
          planId: s.planId,
          planName: s.plan.name,
          planCode: s.plan.code,
          status: s.status,
          startedAt: s.startedAt.toISOString(),
          expiresAt: s.expiresAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
