import { Suspense } from "react";
import { requireSuperAdminPage } from "@/lib/admin-auth";
import { getResolvedEmailConfig } from "@/lib/email/service";
import { getResolvedTripayConfig } from "@/lib/payments/tripay";
import { prisma } from "@/lib/prisma";
import { getAdminSettingsView } from "@/lib/settings/service";
import { getGatewayStatusSummary } from "@/lib/whatsapp/gateway-client";
import { getResolvedWhatsAppConfig } from "@/lib/whatsapp-cloud";
import { PageHeader } from "@/components/ui/page-header";
import { AdminSettingsClient } from "@/components/admin/admin-settings-client";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const { session, admin, user } = await requireSuperAdminPage();
  const canManageSecrets = admin.mfaEnabled && session.mfaVerified;

  const [view, tripayCfg, waCfg, emailCfg, fileAgg, recentLogs, gatewaySummary] =
    await Promise.all([
    getAdminSettingsView(),
    getResolvedTripayConfig(),
    getResolvedWhatsAppConfig(),
    getResolvedEmailConfig(),
    prisma.storedFile.aggregate({
      _count: { _all: true },
      _sum: { sizeBytes: true },
    }),
    prisma.messageDeliveryLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    getGatewayStatusSummary({ includeDecryptedQr: canManageSecrets }),
  ]);

  return (
    <div>
      <PageHeader
        title="Pusat Konfigurasi Platform &amp; Keamanan"
        description="Kelola TriPay, WhatsApp Gateway (Baileys QR / Cloud API) &amp; OTP, Email SMTP, Notifikasi, Keamanan MFA, Storage, dan Integrasi Eksternal dalam satu konsol terenkripsi."
      />
      <Suspense fallback={<div className="py-12 text-sm text-[#647068]">Memuat konsol pengaturan...</div>}>
        <AdminSettingsClient
          initialAdminAccount={{
            id: user.id,
            name: user.name,
            email: user.email,
          }}
          initialSettings={view.settings}
          initialBootstrapEnv={view.bootstrapEnvStatus}
          initialEncryptionStatus={view.encryptionStatus}
          initialMfaStatus={{
            mfaEnabled: admin.mfaEnabled,
            mfaVerified: session.mfaVerified,
            canManageSecrets,
          }}
          initialProviderStatus={{
            tripay: {
              enabled: tripayCfg.enabled,
              configured: tripayCfg.isConfigured,
              mode: tripayCfg.mode,
            },
            whatsapp: {
              enabled: waCfg.enabled,
              configured: waCfg.isConfigured,
              provider: waCfg.provider,
            },
            email: {
              enabled: emailCfg.enabled,
              configured: emailCfg.isConfigured,
              provider: emailCfg.provider,
            },
          }}
          initialStorageStats={{
            totalFiles: fileAgg._count._all,
            totalBytes: fileAgg._sum.sizeBytes ?? 0,
          }}
          initialDeliveryLogs={recentLogs.map((l) => ({
            ...l,
            createdAt: l.createdAt.toISOString(),
          }))}
          initialGatewaySummary={gatewaySummary}
        />
      </Suspense>
    </div>
  );
}
