import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPublicPlatformSettings } from "@/lib/settings/service";
import { PageHeader } from "@/components/ui/page-header";
import { GuestsClient } from "@/components/app/guests-client";

export default async function GuestsPage() {
  const { workspace } = await requireWorkspacePage();

  const [guests, groups, invitation, publicConfig] = await Promise.all([
    prisma.guest.findMany({
      where: { workspaceId: workspace.id },
      include: {
        group: true,
        guestInvitation: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.guestGroup.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { name: "asc" },
    }),
    prisma.invitation.findUnique({
      where: { workspaceId: workspace.id },
      select: { slug: true },
    }),
    getPublicPlatformSettings(),
  ]);

  return (
    <div>
      <PageHeader
        title="Manajemen Tamu & RSVP"
        description="Kelola daftar undangan, grup keluarga, impor/ekspor CSV, serta QR Code dan link personal per tamu."
      />
      <GuestsClient
        initialGuests={guests.map((g) => ({
          id: g.id,
          groupId: g.groupId,
          group: g.group
            ? { id: g.group.id, name: g.group.name, side: g.group.side }
            : null,
          name: g.name,
          category: g.category,
          phone: g.phone,
          whatsapp: g.whatsapp,
          email: g.email,
          invitedCount: g.invitedCount,
          invitationStatus: g.invitationStatus,
          rsvpStatus: g.rsvpStatus,
          attendingCount: g.attendingCount,
          checkedIn: g.checkedIn,
          checkedInAt: g.checkedInAt?.toISOString() ?? null,
          dietaryRequirements: g.dietaryRequirements,
          notes: g.notes,
          guestInvitation: g.guestInvitation
            ? {
                token: g.guestInvitation.token,
                qrPayload: g.guestInvitation.qrPayload,
                openCount: g.guestInvitation.openCount,
              }
            : null,
        }))}
        initialGroups={groups.map((grp) => ({
          id: grp.id,
          name: grp.name,
          side: grp.side,
        }))}
        invitationSlug={invitation?.slug ?? null}
        appUrl={publicConfig.appUrl}
      />
    </div>
  );
}
