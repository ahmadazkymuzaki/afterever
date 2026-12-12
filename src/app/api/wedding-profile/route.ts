import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  AuthorizationError,
  requireWorkspaceApi,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFilesByUrls } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";
import { logActivity } from "@/lib/workspace-defaults";

const safePhotoUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
    message: "URL foto mempelai tidak valid.",
  })
  .nullable()
  .optional();

const updateSchema = z.object({
  partner1Name: z.string().trim().min(2).max(100),
  partner2Name: z.string().trim().min(2).max(100),
  partner1Phone: z.string().trim().max(30).nullable().optional(),
  partner2Phone: z.string().trim().max(30).nullable().optional(),
  partner1PhotoUrl: safePhotoUrl,
  partner2PhotoUrl: safePhotoUrl,
  weddingDate: z.string().nullable().optional(),
  akadDate: z.string().nullable().optional(),
  receptionDate: z.string().nullable().optional(),
  venueName: z.string().trim().max(150).nullable().optional(),
  venueAddress: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  concept: z.string().trim().max(150).nullable().optional(),
  theme: z.string().trim().max(150).nullable().optional(),
  customs: z.string().trim().max(150).nullable().optional(),
  registrationType: z.enum(["KUA", "DUKCAPIL", "OTHER"]).optional(),
  estimatedGuests: z.coerce.number().int().min(1).max(20000).optional(),
});

export async function GET() {
  try {
    const { workspace, weddingProfile } = await requireWorkspaceApi();
    return NextResponse.json({
      workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug },
      profile: weddingProfile,
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat profil." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user, workspace, weddingProfile } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const toDate = (val?: string | null) => (val ? new Date(val) : null);

    const updated = await prisma.weddingProfile.update({
      where: { workspaceId: workspace.id },
      data: {
        partner1Name: d.partner1Name,
        partner2Name: d.partner2Name,
        partner1Phone: d.partner1Phone || null,
        partner2Phone: d.partner2Phone || null,
        partner1PhotoUrl: d.partner1PhotoUrl || null,
        partner2PhotoUrl: d.partner2PhotoUrl || null,
        weddingDate: toDate(d.weddingDate),
        akadDate: toDate(d.akadDate),
        receptionDate: toDate(d.receptionDate),
        venueName: d.venueName || null,
        venueAddress: d.venueAddress || null,
        city: d.city || null,
        concept: d.concept || null,
        theme: d.theme || null,
        customs: d.customs || null,
        registrationType: d.registrationType,
        estimatedGuests: d.estimatedGuests,
      },
    });

    const replacedPhotos: Array<string | null | undefined> = [];
    if (
      weddingProfile?.partner1PhotoUrl &&
      weddingProfile.partner1PhotoUrl !== (d.partner1PhotoUrl || null)
    ) {
      replacedPhotos.push(weddingProfile.partner1PhotoUrl);
    }
    if (
      weddingProfile?.partner2PhotoUrl &&
      weddingProfile.partner2PhotoUrl !== (d.partner2PhotoUrl || null)
    ) {
      replacedPhotos.push(weddingProfile.partner2PhotoUrl);
    }
    if (replacedPhotos.length > 0) {
      await deleteStoredFilesByUrls(workspace.id, replacedPhotos);
    }

    await prisma.weddingWorkspace.update({
      where: { id: workspace.id },
      data: { name: `Pernikahan ${d.partner1Name} & ${d.partner2Name}` },
    });

    await logActivity(
      workspace.id,
      user.id,
      "UPDATE",
      "WEDDING_PROFILE",
      updated.id,
      "Memperbarui profil pernikahan"
    );

    return NextResponse.json({ profile: updated });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[WeddingProfile PATCH] Error:", err);
    return NextResponse.json({ error: "Gagal memperbarui profil." }, { status: 500 });
  }
}
