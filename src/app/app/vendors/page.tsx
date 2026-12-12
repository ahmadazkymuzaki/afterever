import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { VendorsClient } from "@/components/app/vendors-client";
import { UpgradeGate } from "@/components/app/upgrade-gate";

export default async function VendorsPage() {
  const { workspace } = await requireWorkspacePage();
  const entitlements = await getWorkspaceEntitlements(workspace.id);

  const vendors = await prisma.vendor.findMany({
    where: { workspaceId: workspace.id },
    include: {
      payments: { orderBy: { dueDate: "asc" } },
      contracts: { orderBy: { uploadedAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Manajemen Vendor Privat"
        description="Kelola daftar vendor pilihan, bandingkan paket harga, jadwal pembayaran DP/cicilan, dan kontrak."
      />
      {!entitlements.features.vendors ? (
        <UpgradeGate
          featureName="Manajemen Vendor Privat"
          description="Pantau kontrak vendor, jadwal DP/cicilan, kontak PIC, dan sinkronisasi otomatis ke laporan anggaran."
          currentPlanName={entitlements.plan.name}
          isExpired={entitlements.isExpired}
          preservedCount={vendors.length}
          preservedLabel="data vendor"
        />
      ) : (
        <VendorsClient
          initialVendors={vendors.map((v) => ({
            id: v.id,
            name: v.name,
            category: v.category,
            contactPerson: v.contactPerson,
            phone: v.phone,
            whatsapp: v.whatsapp,
            address: v.address,
            website: v.website,
            packageDescription: v.packageDescription,
            estimatedPrice: v.estimatedPrice,
            negotiatedPrice: v.negotiatedPrice,
            bookingDate: v.bookingDate?.toISOString() ?? null,
            bookingStatus: v.bookingStatus,
            notes: v.notes,
            payments: v.payments.map((p) => ({
              id: p.id,
              title: p.title,
              paymentType: p.paymentType,
              amount: p.amount,
              dueDate: p.dueDate?.toISOString() ?? null,
              paidAt: p.paidAt?.toISOString() ?? null,
              status: p.status,
              syncToBudget: p.syncToBudget,
            })),
            contracts: v.contracts.map((c) => ({
              id: c.id,
              title: c.title,
              fileUrl: c.fileUrl,
              uploadedAt: c.uploadedAt.toISOString(),
            })),
          }))}
        />
      )}
    </div>
  );
}
