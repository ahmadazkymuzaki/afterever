import { Suspense } from "react";
import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";
import { PageHeader } from "@/components/ui/page-header";
import { BillingPlansClient } from "@/components/app/billing-plans-client";

export default async function BillingPlansPage() {
  const { workspace, role } = await requireWorkspacePage();
  await ensureDefaultPlansAndSettings();

  const [plans, entitlements] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      include: { entitlements: { orderBy: { featureKey: "asc" } } },
      orderBy: { sortOrder: "asc" },
    }),
    getWorkspaceEntitlements(workspace.id),
  ]);

  return (
    <div>
      <PageHeader
        title="Pilih Paket Langganan"
        description="Bandingkan fitur dan lakukan upgrade melalui TriPay (QRIS, Virtual Account, E-Wallet, dan Minimarket aktif)."
      />
      <Suspense fallback={<div className="h-40 rounded-2xl bg-white" />}>
        <BillingPlansClient
          plans={plans}
          currentPlanCode={entitlements.plan.code}
          userRole={role}
        />
      </Suspense>
    </div>
  );
}
