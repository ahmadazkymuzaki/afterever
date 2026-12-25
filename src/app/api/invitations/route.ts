import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  getWorkspaceEntitlements,
  requireInvitationTemplateAllowed,
} from "@/lib/entitlements";
import { ensureAll50TemplatesInDb } from "@/lib/invitations/sync-templates";
import { isValidQuranAudioUrl } from "@/lib/invitations/music-library";
import { isValidLibraryMusicUrl } from "@/lib/invitations/templates-registry";
import {
  BACKDROP_URL_PATTERN,
  DEFAULT_SECTION_ORDER,
  parseStudioBackdrops,
  type StudioSectionKey,
} from "@/lib/invitations/types";
import { prisma } from "@/lib/prisma";
import { deleteStoredFilesByUrls, extractStoredFileIdFromUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/workspace-defaults";

const safeUrlField = (label: string, allowRelative = true) =>
  z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative }), {
      message: `${label} tidak valid.`,
    })
    .nullable()
    .optional();

const safeMusicUrlField = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) =>
      v === "" ||
      isValidLibraryMusicUrl(v) ||
      isValidQuranAudioUrl(v) ||
      isSafeClientUrl(v, { allowRelative: true }),
    { message: "URL musik latar tidak valid." }
  )
  .nullable()
  .optional();

const hexColorField = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{3,8}$/, "Format warna hex tidak valid.")
  .optional();

const safeFontField = z
  .string()
  .trim()
  .max(80)
  .regex(/^[a-zA-Z0-9\s,'"-]+$/, "Format nama font tidak valid.")
  .optional();

const sectionKeySchema = z.enum(
  DEFAULT_SECTION_ORDER as [StudioSectionKey, ...StudioSectionKey[]]
);

const mansionRoomSchema = z.enum([
  "grand-entrance",
  "grand-lobby",
  "couple-gallery",
  "love-story",
  "wedding-hall",
  "garden-area",
  "rsvp-desk",
  "gift-corner",
]);

const experience3dSchema = z
  .object({
    enabled: z.boolean().optional(),
    worldId: z.enum(["royal-wedding-mansion"]).optional(),
    defaultQuality: z.enum(["auto", "low", "medium", "high"]).optional(),
    openingHeadline: z.string().trim().max(160).optional(),
    decorPreset: z
      .enum(["classic-ivory", "champagne-royale", "blush-velvet"])
      .optional(),
    giftShippingAddress: z.string().trim().max(300).optional(),
    enabledRooms: z.array(mansionRoomSchema).max(12).optional(),
    roomOrder: z.array(mansionRoomSchema).max(12).optional(),
    startRoom: mansionRoomSchema.optional(),
    walkSpeedMultiplier: z.number().min(0.6).max(1.6).optional(),
    lookSensitivity: z.number().min(0.5).max(1.8).optional(),
    showControlHints: z.boolean().optional(),
    enableAmbientAnimations: z.boolean().optional(),
  })
  .optional();

function safeJson(raw: string | null | undefined): unknown {
  if (!raw) return undefined;
  try {
    return (JSON.parse(raw) as { backdrops?: unknown }).backdrops;
  } catch {
    return undefined;
  }
}

const backdropPhotoSchema = z
  .object({
    url: z.string().regex(BACKDROP_URL_PATTERN, "Foto latar harus dari media undangan Anda."),
    dim: z.number().min(0).max(0.85).optional(),
    focus: z.enum(["top", "center", "bottom"]).optional(),
  })
  .optional();

const studioConfigSchema = z
  .object({
    backdrops: z
      .object({ hero: backdropPhotoSchema, middle: backdropPhotoSchema, closing: backdropPhotoSchema })
      .optional(),
    smoothScroll: z.boolean().optional(),
    cursorGlow: z.boolean().optional(),
    motionIntensity: z.enum(["soft", "balanced", "dramatic"]).optional(),
    secondaryColor: hexColorField,
    textColor: hexColorField,
    buttonColor: hexColorField,
    overlayOpacity: z.number().min(0).max(0.85).optional(),
    openingStyle: z
      .enum([
        "envelope-opening",
        "curtain-reveal",
        "book-opening",
        "royal-gate",
        "cinematic-reveal",
        "floral-reveal",
        "glass-reveal",
        "pixel-world",
        "3d-door",
        "paper-unfold",
        "sunrise-reveal",
        "mountain-gate",
        "adventure-journal",
        "cinematic-fade",
        "floating-photo-reveal",
        "layered-paper-opening",
        "starfield-reveal",
        "watercolor-reveal",
        "vintage-postcard-opening",
        "luxury-frame-reveal",
      ])
      .optional(),
    decorationStyle: z.enum(["minimal", "balanced", "ornate"]).optional(),
    shadowIntensity: z.enum(["soft", "balanced", "elevated"]).optional(),
    motionPreset: z
      .enum([
        "elegant",
        "luxury",
        "romantic",
        "cinematic",
        "minimal",
        "floral",
        "islamic",
        "nature",
        "adventure",
        "modern",
      ])
      .optional(),
    scrollAnimation: z
      .enum([
        "fade",
        "slide-up",
        "slide-side",
        "stagger",
        "image-mask",
        "text-line",
        "parallax",
        "scale",
        "blur-focus",
        "timeline",
      ])
      .optional(),
    textAnimation: z
      .enum([
        "letter-reveal",
        "line-reveal",
        "word-stagger",
        "elegant-fade",
        "tracking-expand",
      ])
      .optional(),
    galleryAnimation: z
      .enum([
        "masonry-stagger",
        "mask-zoom",
        "polaroid-fan",
        "film-glide",
        "clean-fade",
      ])
      .optional(),
    enableParallax: z.boolean().optional(),
    reducedMotion: z.enum(["system", "always", "off"]).optional(),
    guestGreetingPrefix: z.string().trim().max(80).optional(),
    greetingTitle: z.string().trim().max(140).optional(),
    greetingBody: z.string().trim().max(600).optional(),
    liveStreamUrl: safeUrlField("URL Live Streaming", false),
    liveStreamTitle: z.string().trim().max(120).optional(),
    liveStreamTime: z.string().trim().max(80).optional(),
    musicVolume: z.number().min(0).max(1).optional(),
    heroAlignment: z.enum(["center", "left"]).optional(),
    enableInteractive: z.boolean().optional(),
    sectionOrder: z.array(sectionKeySchema).max(20).optional(),
    musicMode: z.enum(["none", "library", "quran", "upload"]).optional(),
    quranVerseId: z
      .enum(["ar-rum-21", "an-nisa-1", "al-furqan-74", "an-nahl-72", "al-baqarah-187"])
      .optional(),
    musicAutoplayAfterOpen: z.boolean().optional(),
    musicStartSeconds: z.number().min(0).max(600).optional(),
    musicLoop: z.boolean().optional(),
    musicRightsConfirmed: z.boolean().optional(),
    sectionTransition: z
      .enum(["fade-up", "curtain-slide", "cinematic-zoom", "editorial-reveal"])
      .optional(),
    experience3d: experience3dSchema,
  })
  .optional();

const patchSchema = z.object({
  templateId: z.string().optional(),
  slug: z.string().trim().min(3).max(80).optional(),
  isPublished: z.boolean().optional(),
  headline: z.string().trim().max(120).nullable().optional(),
  partner1FullName: z.string().trim().min(2).max(150).optional(),
  partner1Parents: z.string().trim().max(250).nullable().optional(),
  partner1PhotoUrl: safeUrlField("URL foto Mempelai 1"),
  partner2FullName: z.string().trim().min(2).max(150).optional(),
  partner2Parents: z.string().trim().max(250).nullable().optional(),
  partner2PhotoUrl: safeUrlField("URL foto Mempelai 2"),
  coverImageUrl: safeUrlField("URL foto sampul"),
  akadTitle: z.string().trim().max(120).optional(),
  akadDate: z.string().nullable().optional(),
  akadTime: z.string().trim().max(80).nullable().optional(),
  akadVenue: z.string().trim().max(200).nullable().optional(),
  akadAddress: z.string().trim().max(400).nullable().optional(),
  receptionTitle: z.string().trim().max(120).optional(),
  receptionDate: z.string().nullable().optional(),
  receptionTime: z.string().trim().max(80).nullable().optional(),
  receptionVenue: z.string().trim().max(200).nullable().optional(),
  receptionAddress: z.string().trim().max(400).nullable().optional(),
  googleMapsUrl: safeUrlField("URL Google Maps", false),
  loveStory: z.string().trim().max(3000).nullable().optional(),
  musicUrl: safeMusicUrlField,
  musicTitle: z.string().trim().max(150).nullable().optional(),
  bankName: z.string().trim().max(80).nullable().optional(),
  bankAccountNo: z.string().trim().max(60).nullable().optional(),
  bankAccountName: z.string().trim().max(120).nullable().optional(),
  qrisImageUrl: safeUrlField("URL gambar QRIS"),
  closingMessage: z.string().trim().max(1000).nullable().optional(),
  studioConfig: studioConfigSchema,
  settings: z
    .object({
      primaryColor: hexColorField,
      backgroundColor: hexColorField,
      fontHeading: safeFontField,
      fontBody: safeFontField,
      showCountdown: z.boolean().optional(),
      showGallery: z.boolean().optional(),
      showLoveStory: z.boolean().optional(),
      showDigitalGift: z.boolean().optional(),
      showRsvp: z.boolean().optional(),
      showGuestbook: z.boolean().optional(),
      enableMusic: z.boolean().optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    await ensureAll50TemplatesInDb();
    const [invitation, templates, entitlements] = await Promise.all([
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
    ]);
    return NextResponse.json({
      invitation,
      templates,
      entitlements: {
        premiumInvitations: entitlements.features.premiumInvitations,
        effectiveTier: entitlements.effectiveTier,
      },
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat undangan." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    await ensureAll50TemplatesInDb();
    const existing = await prisma.invitation.findUnique({
      where: { workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data undangan tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.templateId !== undefined) {
      const tpl = await prisma.invitationTemplate.findUnique({
        where: { id: d.templateId },
        select: { id: true },
      });
      if (!tpl) {
        return NextResponse.json(
          { error: "Template undangan tidak ditemukan." },
          { status: 404 }
        );
      }
      await requireInvitationTemplateAllowed(workspace.id, d.templateId);
    }

    // Security IDOR guard: ensure any referenced stored file URL belongs to this workspace
    const referencedUrls = [
      d.musicUrl,
      d.coverImageUrl,
      d.partner1PhotoUrl,
      d.partner2PhotoUrl,
      d.qrisImageUrl,
    ].filter((u): u is string => Boolean(u));
    // Backdrops are shown to guests, so they must also be public files of this workspace.
    const backdropUrls = Object.values(d.studioConfig?.backdrops ?? {})
      .map((b) => b?.url)
      .filter((u): u is string => Boolean(u));
    for (const refUrl of [...referencedUrls, ...backdropUrls]) {
      const fileId = extractStoredFileIdFromUrl(refUrl);
      if (fileId) {
        const stored = await prisma.storedFile.findUnique({
          where: { id: fileId },
          select: { workspaceId: true, isPublic: true },
        });
        if (
          !stored ||
          stored.workspaceId !== workspace.id ||
          (backdropUrls.includes(refUrl) && !stored.isPublic)
        ) {
          return NextResponse.json(
            { error: "File media/audio tidak ditemukan di workspace Anda." },
            { status: 403 }
          );
        }
      }
    }

    let nextSlug: string | undefined;
    if (d.slug !== undefined) {
      nextSlug = slugify(d.slug);
      if (nextSlug.length < 3) {
        return NextResponse.json(
          { error: "Slug undangan minimal 3 karakter alfanumerik." },
          { status: 400 }
        );
      }
      const conflict = await prisma.invitation.findFirst({
        where: { slug: nextSlug, id: { not: existing.id } },
      });
      if (conflict) {
        return NextResponse.json(
          { error: `Slug "/i/${nextSlug}" sudah digunakan pasangan lain.` },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.invitation.update({
      where: { id: existing.id },
      data: {
        ...(d.templateId !== undefined ? { templateId: d.templateId } : {}),
        ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
        ...(d.isPublished !== undefined
          ? {
              isPublished: d.isPublished,
              publishedAt: d.isPublished
                ? existing.publishedAt ?? new Date()
                : null,
            }
          : {}),
        ...(d.headline !== undefined ? { headline: d.headline || null } : {}),
        ...(d.partner1FullName !== undefined
          ? { partner1FullName: d.partner1FullName }
          : {}),
        ...(d.partner1Parents !== undefined
          ? { partner1Parents: d.partner1Parents || null }
          : {}),
        ...(d.partner1PhotoUrl !== undefined
          ? { partner1PhotoUrl: d.partner1PhotoUrl || null }
          : {}),
        ...(d.partner2FullName !== undefined
          ? { partner2FullName: d.partner2FullName }
          : {}),
        ...(d.partner2Parents !== undefined
          ? { partner2Parents: d.partner2Parents || null }
          : {}),
        ...(d.partner2PhotoUrl !== undefined
          ? { partner2PhotoUrl: d.partner2PhotoUrl || null }
          : {}),
        ...(d.coverImageUrl !== undefined
          ? { coverImageUrl: d.coverImageUrl || null }
          : {}),
        ...(d.akadTitle !== undefined ? { akadTitle: d.akadTitle } : {}),
        ...(d.akadDate !== undefined
          ? { akadDate: d.akadDate ? new Date(d.akadDate) : null }
          : {}),
        ...(d.akadTime !== undefined ? { akadTime: d.akadTime || null } : {}),
        ...(d.akadVenue !== undefined ? { akadVenue: d.akadVenue || null } : {}),
        ...(d.akadAddress !== undefined
          ? { akadAddress: d.akadAddress || null }
          : {}),
        ...(d.receptionTitle !== undefined
          ? { receptionTitle: d.receptionTitle }
          : {}),
        ...(d.receptionDate !== undefined
          ? { receptionDate: d.receptionDate ? new Date(d.receptionDate) : null }
          : {}),
        ...(d.receptionTime !== undefined
          ? { receptionTime: d.receptionTime || null }
          : {}),
        ...(d.receptionVenue !== undefined
          ? { receptionVenue: d.receptionVenue || null }
          : {}),
        ...(d.receptionAddress !== undefined
          ? { receptionAddress: d.receptionAddress || null }
          : {}),
        ...(d.googleMapsUrl !== undefined
          ? { googleMapsUrl: d.googleMapsUrl || null }
          : {}),
        ...(d.loveStory !== undefined ? { loveStory: d.loveStory || null } : {}),
        ...(d.musicUrl !== undefined ? { musicUrl: d.musicUrl || null } : {}),
        ...(d.musicTitle !== undefined ? { musicTitle: d.musicTitle || null } : {}),
        ...(d.bankName !== undefined ? { bankName: d.bankName || null } : {}),
        ...(d.bankAccountNo !== undefined
          ? { bankAccountNo: d.bankAccountNo || null }
          : {}),
        ...(d.bankAccountName !== undefined
          ? { bankAccountName: d.bankAccountName || null }
          : {}),
        ...(d.qrisImageUrl !== undefined
          ? { qrisImageUrl: d.qrisImageUrl || null }
          : {}),
        ...(d.closingMessage !== undefined
          ? { closingMessage: d.closingMessage || null }
          : {}),
        ...(d.settings
          ? {
              settings: {
                upsert: {
                  create: d.settings,
                  update: d.settings,
                },
              },
            }
          : {}),
        ...(d.studioConfig
          ? {
              sections: {
                upsert: {
                  where: {
                    invitationId_sectionKey: {
                      invitationId: existing.id,
                      sectionKey: "STUDIO_CONFIG",
                    },
                  },
                  create: {
                    sectionKey: "STUDIO_CONFIG",
                    title: "Creative Studio Configuration",
                    content: JSON.stringify(d.studioConfig),
                    isVisible: true,
                    sortOrder: 0,
                  },
                  update: {
                    content: JSON.stringify(d.studioConfig),
                  },
                },
              },
            }
          : {}),
      },
      include: {
        template: true,
        settings: true,
        sections: { where: { sectionKey: "STUDIO_CONFIG" } },
        media: { orderBy: { sortOrder: "asc" } },
      },
    });

    const replacedUrls: Array<string | null | undefined> = [];
    if (
      d.partner1PhotoUrl !== undefined &&
      existing.partner1PhotoUrl &&
      existing.partner1PhotoUrl !== (d.partner1PhotoUrl || null)
    ) {
      replacedUrls.push(existing.partner1PhotoUrl);
    }
    if (
      d.partner2PhotoUrl !== undefined &&
      existing.partner2PhotoUrl &&
      existing.partner2PhotoUrl !== (d.partner2PhotoUrl || null)
    ) {
      replacedUrls.push(existing.partner2PhotoUrl);
    }
    if (
      d.coverImageUrl !== undefined &&
      existing.coverImageUrl &&
      existing.coverImageUrl !== (d.coverImageUrl || null)
    ) {
      replacedUrls.push(existing.coverImageUrl);
    }
    if (
      d.musicUrl !== undefined &&
      existing.musicUrl &&
      !isValidLibraryMusicUrl(existing.musicUrl) &&
      existing.musicUrl !== (d.musicUrl || null)
    ) {
      replacedUrls.push(existing.musicUrl);
    }
    if (
      d.qrisImageUrl !== undefined &&
      existing.qrisImageUrl &&
      existing.qrisImageUrl !== (d.qrisImageUrl || null)
    ) {
      replacedUrls.push(existing.qrisImageUrl);
    }
    // Never delete a photo still used as a section backdrop (e.g. an old cover picked as backdrop).
    let backdropInUse = backdropUrls;
    if (!d.studioConfig) {
      const section = await prisma.invitationSection.findFirst({
        where: { invitationId: existing.id, sectionKey: "STUDIO_CONFIG" },
        select: { content: true },
      });
      backdropInUse = Object.values(parseStudioBackdrops(safeJson(section?.content))).map((b) => b!.url);
    }
    const deletable = replacedUrls.filter((u): u is string => Boolean(u) && !backdropInUse.includes(u as string));
    if (deletable.length > 0) {
      await deleteStoredFilesByUrls(workspace.id, deletable);
    }

    if (d.isPublished !== undefined) {
      await logActivity(
        workspace.id,
        user.id,
        "PUBLISH",
        "INVITATION",
        updated.id,
        d.isPublished
          ? `Mempublikasikan undangan digital /i/${updated.slug}`
          : `Menonaktifkan publikasi undangan /i/${updated.slug}`
      );
    }

    return NextResponse.json({ invitation: updated });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menyimpan undangan." }, { status: 500 });
  }
}
