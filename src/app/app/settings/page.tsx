import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPublicPlatformSettings } from "@/lib/settings/service";
import { PageHeader } from "@/components/ui/page-header";
import { SettingsClient } from "@/components/app/settings-client";

export default async function SettingsPage() {
  const { user, workspace, role } = await requireWorkspacePage();

  const [members, invitations, publicConfig] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId: workspace.id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profile: { select: { avatarUrl: true, phone: true } },
          },
        },
      },
      orderBy: { joinedAt: "asc" },
    }),
    prisma.workspaceInvitation.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: "desc" },
    }),
    getPublicPlatformSettings(),
  ]);

  return (
    <div>
      <PageHeader
        title="Pengaturan & Kolaborasi"
        description="Kelola profil akun pribadi Anda dan undang pasangan ke workspace bersama."
      />
      <SettingsClient
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
          phone: user.profile?.phone ?? "",
          bio: user.profile?.bio ?? "",
          avatarUrl: user.profile?.avatarUrl ?? "",
        }}
        role={role}
        members={members.map((m) => ({
          ...m,
          joinedAt: m.joinedAt.toISOString(),
        }))}
        invitations={invitations.map((i) => ({
          id: i.id,
          email: i.email,
          status: i.status,
          token: i.token,
          expiresAt: i.expiresAt.toISOString(),
        }))}
        appUrl={publicConfig.appUrl}
      />
    </div>
  );
}
