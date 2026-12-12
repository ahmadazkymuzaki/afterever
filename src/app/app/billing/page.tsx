import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { PageHeader } from "@/components/ui/page-header";
import { BillingOverviewClient } from "@/components/app/billing-overview-client";

export default async function BillingPage() {
  const { workspace, role } = await requireWorkspacePage();
  const entitlements = await getWorkspaceEntitlements(workspace.id);

  return (
    <div>
      <PageHeader
        title="Langganan &amp; Billing"
        description="Kelola paket langganan workspace, kuota penggunaan, tanggal perpanjangan, dan akses fitur."
      />
      <BillingOverviewClient entitlements={entitlements} userRole={role} />
    </div>
  );
}
