import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { parseStudioCustomization } from "@/lib/invitations/types";
import { extractStoredFileIdFromUrl } from "@/lib/storage";
import { PublicInvitationView } from "@/components/public/public-invitation-view";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const invitation = await prisma.invitation.findUnique({
    where: { slug },
    select: {
      isPublished: true,
      headline: true,
      partner1FullName: true,
      partner2FullName: true,
      akadVenue: true,
      workspace: { select: { status: true } },
    },
  });

  if (!invitation || !invitation.isPublished || invitation.workspace.status === "SUSPENDED") {
    return {
      title: "Undangan Pernikahan",
    };
  }

  const couple = `${invitation.partner1FullName} & ${invitation.partner2FullName}`;
  return {
    title: `${invitation.headline || "Pernikahan"} ${couple}`,
    description: `Undangan pernikahan digital resmi ${couple}${
      invitation.akadVenue ? ` di ${invitation.akadVenue}` : ""
    }. Konfirmasi kehadiran dan kirimkan doa restu secara online.`,
    openGraph: {
      title: `${invitation.headline || "Pernikahan"} ${couple}`,
      description: `Anda diundang ke hari bahagia ${couple}.`,
      type: "website",
    },
  };
}

export default async function PublicInvitationPage({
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
      template: { select: { code: true, fontHeading: true, fontBody: true } },
      settings: true,
      sections: { where: { sectionKey: "STUDIO_CONFIG" } },
      media: { orderBy: { sortOrder: "asc" } },
      rsvpResponses: {
        orderBy: { submittedAt: "desc" },
        take: 40,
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
      where: {
        token: to,
        workspaceId: invitation.workspaceId,
      },
      include: { guest: true },
    });

    if (guestInv) {
      await prisma.$transaction([
        prisma.guestInvitation.update({
          where: { id: guestInv.id },
          data: {
            openedAt: guestInv.openedAt ?? new Date(),
            openCount: { increment: 1 },
          },
        }),
        prisma.guest.update({
          where: { id: guestInv.guestId },
          data: { invitationStatus: "OPENED" },
        }),
      ]);

      const qrDataUrl = await QRCode.toDataURL(guestInv.qrPayload, {
        width: 240,
        margin: 2,
      });

      personalizedGuest = {
        name: guestInv.guest.name,
        token: guestInv.token,
        qrDataUrl,
        qrPayload: guestInv.qrPayload,
      };
    }
  }

  const studioSection = invitation.sections[0];
  const studioConfig = parseStudioCustomization(studioSection?.content);
  const publicSafeMusicUrl = extractStoredFileIdFromUrl(invitation.musicUrl)
    ? `/api/public/invitations/${invitation.slug}/audio`
    : invitation.musicUrl;

  return (
    <PublicInvitationView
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
        musicUrl: publicSafeMusicUrl,
        musicTitle: invitation.musicTitle,
        bankName: invitation.bankName,
        bankAccountNo: invitation.bankAccountNo,
        bankAccountName: invitation.bankAccountName,
        qrisImageUrl: invitation.qrisImageUrl,
        closingMessage: invitation.closingMessage,
        studioConfig,
        media: invitation.media.map((m) => ({
          id: m.id,
          url: m.url,
          caption: m.caption,
        })),
        settings: {
          primaryColor: invitation.settings?.primaryColor ?? "#5C7C67",
          backgroundColor: invitation.settings?.backgroundColor ?? "#FAF8F5",
          fontHeading: invitation.settings?.fontHeading ?? invitation.template?.fontHeading ?? "Cormorant Garamond",
          fontBody: invitation.settings?.fontBody ?? invitation.template?.fontBody ?? "Plus Jakarta Sans",
          showCountdown: invitation.settings?.showCountdown ?? true,
          showGallery: invitation.settings?.showGallery ?? true,
          showLoveStory: invitation.settings?.showLoveStory ?? true,
          showDigitalGift: invitation.settings?.showDigitalGift ?? true,
          showRsvp: invitation.settings?.showRsvp ?? true,
          showGuestbook: invitation.settings?.showGuestbook ?? true,
          enableMusic: invitation.settings?.enableMusic ?? false,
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
