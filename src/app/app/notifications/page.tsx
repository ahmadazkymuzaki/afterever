import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWorkspaceAlerts } from "@/lib/alerts";
import { getResolvedEmailConfig } from "@/lib/email/service";
import { getResolvedWhatsAppConfig } from "@/lib/whatsapp-cloud";
import { PageHeader } from "@/components/ui/page-header";
import { NotificationsClient } from "@/components/app/notifications-client";

export default async function NotificationsPage() {
  const { workspace } = await requireWorkspacePage();

  await generateWorkspaceAlerts(workspace.id);
  const [notifications, emailCfg, waCfg] = await Promise.all([
    prisma.notification.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
    }),
    getResolvedEmailConfig(),
    getResolvedWhatsAppConfig(),
  ]);

  return (
    <div>
      <PageHeader
        title="Pusat Notifikasi"
        description="Pantau pengingat tenggat tugas, jatuh tempo vendor, RSVP tamu, pencapaian tabungan, dan undangan pasangan."
      />
      <NotificationsClient
        initialNotifications={notifications.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          message: n.message,
          linkUrl: n.linkUrl,
          isRead: n.isRead,
          createdAt: n.createdAt.toISOString(),
        }))}
        smtpConfigured={emailCfg.enabled && emailCfg.isConfigured}
        whatsappConfigured={waCfg.enabled && waCfg.isConfigured}
      />
    </div>
  );
}
