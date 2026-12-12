import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { CheckinClient } from "@/components/app/checkin-client";
import { UpgradeGate } from "@/components/app/upgrade-gate";

export default async function CheckinPage() {
  const { workspace } = await requireWorkspacePage();
  const entitlements = await getWorkspaceEntitlements(workspace.id);

  const guests = await prisma.guest.findMany({
    where: { workspaceId: workspace.id },
    include: { group: true, guestInvitation: true },
    orderBy: [{ checkedInAt: "desc" }, { name: "asc" }],
  });

  return (
    <div>
      <PageHeader
        title="QR Code Check-in Tamu"
        description="Pindai kode QR undangan atau verifikasi tamu secara manual di meja penerima tamu dengan proteksi anti-duplikasi."
      />
      {!entitlements.features.qrCheckin ? (
        <UpgradeGate
          featureName="QR Code Check-in Tamu"
          description="Gunakan pemindai QR check-in cepat di meja penerima tamu lengkap dengan pencegahan scan ganda real-time."
          currentPlanName={entitlements.plan.name}
          isExpired={entitlements.isExpired}
          preservedCount={guests.length}
          preservedLabel="tamu terdaftar"
        />
      ) : (
        <CheckinClient
          initialGuests={guests.map((g) => ({
            id: g.id,
            name: g.name,
            category: g.category,
            invitedCount: g.invitedCount,
            attendingCount: g.attendingCount,
            rsvpStatus: g.rsvpStatus,
            checkedIn: g.checkedIn,
            checkedInAt: g.checkedInAt?.toISOString() ?? null,
            groupName: g.group?.name ?? null,
            qrPayload: g.guestInvitation?.qrPayload ?? null,
          }))}
        />
      )}
    </div>
  );
}
