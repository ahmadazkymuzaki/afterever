import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { AdminUsersClient } from "@/components/admin/admin-users-client";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      suspendedReason: true,
      emailVerifiedAt: true,
      createdAt: true,
      platformAdmin: { select: { role: true, isActive: true } },
      workspaceMemberships: {
        include: {
          workspace: {
            select: {
              name: true,
              subscriptions: {
                where: { isCurrent: true },
                include: { plan: { select: { name: true } } },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return (
    <div>
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola seluruh akun pengguna terdaftar, verifikasi email, dan penangguhan akses akun."
      />
      <AdminUsersClient
        initialUsers={users.map((u) => {
          const membership = u.workspaceMemberships[0];
          const sub = membership?.workspace.subscriptions[0];
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            status: u.status,
            suspendedReason: u.suspendedReason,
            emailVerifiedAt: u.emailVerifiedAt?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
            isSuperAdmin: Boolean(u.platformAdmin?.isActive),
            workspaceName: membership?.workspace.name ?? null,
            planName: sub?.plan.name ?? null,
          };
        })}
      />
    </div>
  );
}
