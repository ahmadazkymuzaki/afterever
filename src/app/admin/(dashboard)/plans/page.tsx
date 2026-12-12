import { prisma } from "@/lib/prisma";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";
import { PageHeader } from "@/components/ui/page-header";
import { AdminPlansClient } from "@/components/admin/admin-plans-client";

export const dynamic = "force-dynamic";

export default async function AdminPlansPage() {
  await ensureDefaultPlansAndSettings();
  const plans = await prisma.subscriptionPlan.findMany({
    include: {
      entitlements: { orderBy: { featureKey: "asc" } },
    },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Konfigurasi Paket &amp; Harga"
        description="Atur harga paket, batas tamu/penyimpanan, masa tenggang, serta izin fitur tanpa hardcode."
      />
      <AdminPlansClient initialPlans={plans} />
    </div>
  );
}
