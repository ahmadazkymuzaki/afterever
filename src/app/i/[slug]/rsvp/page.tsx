import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PublicInvitationView } from "@/components/public/public-invitation-view";

export const dynamic = "force-dynamic";

export default async function PublicInvitationRsvpPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ to?: string }>;
}) {
  const { slug } = await params;
  const { to } = await searchParams;

  const invitation = await prisma.invitation.findUnique({
    where: { slug },
    include: {
      workspace: { select: { status: true } },
      template: { select: { code: true } },
      settings: true,
      rsvpResponses: {
        orderBy: { submittedAt: "desc" },
        take: 30,
        select: {
          id: true,
          guestName: true,
          status: true,
          message: true,
          submittedAt: true,
        },
      },
    },
  });

  if (!invitation || !invitation.isPublished || invitation.workspace.status === "SUSPENDED") {
    notFound();
  }

  let personalizedGuest: {
    name: string;
    token: string;
    qrDataUrl: string;
    qrPayload: string;
  } | null = null;

  if (to) {
    const guestInv = await prisma.guestInvitation.findFirst({
      where: { token: to, workspaceId: invitation.workspaceId },
      include: { guest: true },
    });
    if (guestInv) {
      personalizedGuest = {
        name: guestInv.guest.name,
        token: guestInv.token,
        qrDataUrl: "",
        qrPayload: guestInv.qrPayload,
      };
    }
  }

  return (
    <PublicInvitationView
      onlyRsvp
      data={{
        slug: invitation.slug,
        templateCode: invitation.template?.code ?? null,
        headline: invitation.headline,
        partner1FullName: invitation.partner1FullName,
        partner1Parents: invitation.partner1Parents,
        partner1PhotoUrl: invitation.partner1PhotoUrl,
        partner2FullName: invitation.partner2FullName,
        partner2Parents: invitation.partner2Parents,
        partner2PhotoUrl: invitation.partner2PhotoUrl,
        coverImageUrl: invitation.coverImageUrl,
        akadTitle: invitation.akadTitle,
        akadDate: invitation.akadDate?.toISOString() ?? null,
        akadTime: invitation.akadTime,
        akadVenue: invitation.akadVenue,
        akadAddress: invitation.akadAddress,
        receptionTitle: invitation.receptionTitle,
        receptionDate: invitation.receptionDate?.toISOString() ?? null,
        receptionTime: invitation.receptionTime,
        receptionVenue: invitation.receptionVenue,
        receptionAddress: invitation.receptionAddress,
        googleMapsUrl: invitation.googleMapsUrl,
        loveStory: invitation.loveStory,
        musicUrl: invitation.musicUrl,
        bankName: invitation.bankName,
        bankAccountNo: invitation.bankAccountNo,
        bankAccountName: invitation.bankAccountName,
        qrisImageUrl: invitation.qrisImageUrl,
        closingMessage: invitation.closingMessage,
        media: [],
        settings: {
          primaryColor: invitation.settings?.primaryColor ?? "#5C7C67",
          backgroundColor: invitation.settings?.backgroundColor ?? "#FAF8F5",
          showCountdown: false,
          showGallery: false,
          showLoveStory: false,
          showDigitalGift: false,
          showRsvp: true,
          showGuestbook: true,
          enableMusic: false,
        },
        wishes: invitation.rsvpResponses.map((w) => ({
          id: w.id,
          guestName: w.guestName,
          status: w.status,
          message: w.message,
          submittedAt: w.submittedAt.toISOString(),
        })),
      }}
      personalizedGuest={personalizedGuest}
    />
  );
}
