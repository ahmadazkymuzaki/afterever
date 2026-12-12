import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, workspace, weddingProfile, role } = await requireWorkspacePage();

  const [unreadNotifications, entitlements] = await Promise.all([
    prisma.notification.count({
      where: {
        workspaceId: workspace.id,
        isRead: false,
      },
    }),
    getWorkspaceEntitlements(workspace.id),
  ]);

  const displayName = weddingProfile
    ? `${weddingProfile.partner1Name.split(" ")[0]} & ${weddingProfile.partner2Name.split(" ")[0]}`
    : workspace.name;

  return (
    <AppShell
      workspaceName={displayName}
      userName={user.name}
      userAvatar={user.profile?.avatarUrl}
      userRole={role}
      unreadNotifications={unreadNotifications}
      subscriptionInfo={{
        planName: entitlements.plan.name,
        tier: entitlements.effectiveTier,
        status: entitlements.subscription.status,
        isExpired: entitlements.isExpired,
        isGracePeriod: entitlements.isGracePeriod,
        daysRemaining: entitlements.daysRemaining,
      }}
    >
      {children}
    </AppShell>
  );
}
