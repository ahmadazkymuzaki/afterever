import { requireWorkspacePage } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { ensureAll50TemplatesInDb } from "@/lib/invitations/sync-templates";
import { getTemplateDemoMap } from "@/lib/invitations/template-demo-service";
import { INVITATION_TEMPLATES } from "@/lib/invitations/templates-registry";
import { parseStudioCustomization } from "@/lib/invitations/types";
import { prisma } from "@/lib/prisma";
import { getPublicPlatformSettings } from "@/lib/settings/service";
import { getResolvedWhatsAppConfig } from "@/lib/whatsapp-cloud";
import { PageHeader } from "@/components/ui/page-header";
import { InvitationsClient } from "@/components/app/invitations-client";

export default async function InvitationsPage({
  searchParams,
}: {
  searchParams: Promise<{ selectTemplate?: string }>;
}) {
  const [{ workspace }, resolvedSearch] = await Promise.all([
    requireWorkspacePage(),
    searchParams,
  ]);

  await ensureAll50TemplatesInDb();

  const [invitation, templates, entitlements, waTemplates, guests, publicConfig, waConfig, demoMap] =
    await Promise.all([
      prisma.invitation.findUnique({
        where: { workspaceId: workspace.id },
        include: {
          template: true,
          settings: true,
          sections: { where: { sectionKey: "STUDIO_CONFIG" } },
          media: { orderBy: { sortOrder: "asc" } },
        },
      }),
      prisma.invitationTemplate.findMany({ orderBy: { name: "asc" } }),
      getWorkspaceEntitlements(workspace.id),
      prisma.invitationMessageTemplate.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { createdAt: "asc" },
      }),
      prisma.guest.findMany({
        where: { workspaceId: workspace.id },
        include: { guestInvitation: { select: { token: true } } },
        orderBy: { createdAt: "desc" },
      }),
      getPublicPlatformSettings(),
      getResolvedWhatsAppConfig(),
      getTemplateDemoMap(),
    ]);

  if (!invitation) {
    return null;
  }

  const studioSection = invitation.sections[0];
  const initialStudioConfig = parseStudioCustomization(studioSection?.content);

  return (
    <div>
      <PageHeader
        title="Undangan Digital, Creative Studio & Distribusi"
        description={`Pilih dari ${INVITATION_TEMPLATES.length} template interaktif, desain dengan EverAfter Creative Studio, kelola galeri prewedding, serta bagikan link personal via WhatsApp.`}
      />
      <InvitationsClient
        initialInvitation={{
          ...invitation,
          akadDate: invitation.akadDate?.toISOString() ?? null,
          receptionDate: invitation.receptionDate?.toISOString() ?? null,
          media: invitation.media.map((m) => ({
            id: m.id,
            mediaType: m.mediaType,
            url: m.url,
            caption: m.caption,
          })),
        }}
        initialStudioConfig={initialStudioConfig}
        templates={templates.map((t) => ({
          id: t.id,
          code: t.code,
          name: t.name,
          description: t.description,
          previewColor: t.previewColor,
          accentColor: t.accentColor,
          fontHeading: t.fontHeading,
          fontBody: t.fontBody,
          isPremium: t.isPremium,
        }))}
        canUsePremiumTemplates={entitlements.features.premiumInvitations}
        initialSelectTemplateCode={resolvedSearch.selectTemplate ?? null}
        initialWaTemplates={waTemplates.map((wt) => ({
          id: wt.id,
          name: wt.name,
          tone: wt.tone,
          body: wt.body,
        }))}
        initialGuests={guests.map((g) => ({
          id: g.id,
          name: g.name,
          category: g.category,
          whatsapp: g.whatsapp,
          phone: g.phone,
          invitationStatus: g.invitationStatus,
          rsvpStatus: g.rsvpStatus,
          checkedIn: g.checkedIn,
          token: g.guestInvitation?.token ?? null,
        }))}
        cloudApiConfigured={waConfig.enabled && waConfig.isConfigured}
        appUrl={publicConfig.appUrl}
        demoMap={demoMap}
      />
    </div>
  );
}
