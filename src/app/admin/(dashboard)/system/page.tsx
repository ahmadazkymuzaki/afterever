import { requireSuperAdminPage } from "@/lib/admin-auth";
import { PageHeader } from "@/components/ui/page-header";
import { SystemUpdatePanel } from "@/components/admin/system-update-panel";
import { getUpdateRunStatus, getVersionInfo } from "@/lib/system-update";

export const dynamic = "force-dynamic";

export default async function AdminSystemPage() {
  const { session, admin } = await requireSuperAdminPage();
  const [version, run] = await Promise.all([getVersionInfo(), getUpdateRunStatus()]);

  return (
    <div>
      <PageHeader
        title="Sistem & Update"
        description="Versi aplikasi yang berjalan, cek pembaruan dari GitHub, dan jalankan update server."
      />
      <SystemUpdatePanel
        initialVersion={version}
        initialRun={run}
        mfaReady={admin.mfaEnabled && session.mfaVerified}
      />
    </div>
  );
}
