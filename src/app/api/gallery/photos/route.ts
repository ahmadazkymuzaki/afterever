import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeClientUrl } from "@/lib/url-safety";

const schema = z.object({
  albumId: z.string().min(1),
  url: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL media galeri tidak valid.",
    }),
  mediaType: z.enum(["IMAGE", "VIDEO"]).default("IMAGE"),
  caption: z.string().trim().max(250).nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data foto tidak valid." }, { status: 400 });
    }

    const album = await prisma.galleryAlbum.findFirst({
      where: { id: parsed.data.albumId, workspaceId: workspace.id },
    });
    if (!album) {
      return NextResponse.json({ error: "Album tidak ditemukan." }, { status: 404 });
    }

    const photo = await prisma.galleryPhoto.create({
      data: {
        workspaceId: workspace.id,
        albumId: album.id,
        url: parsed.data.url,
        mediaType: parsed.data.mediaType,
        caption: parsed.data.caption || null,
      },
    });

    return NextResponse.json({ photo }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menyimpan media galeri." }, { status: 500 });
  }
}
