import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  name: z.string().trim().min(1, "Nama album wajib diisi.").max(120),
  albumType: z
    .enum(["PREWEDDING", "PREPARATION", "WEDDING_DAY", "CUSTOM"])
    .default("CUSTOM"),
  description: z.string().trim().max(500).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const albums = await prisma.galleryAlbum.findMany({
      where: { workspaceId: workspace.id },
      include: { photos: { orderBy: { createdAt: "desc" } } },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ albums });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat album." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data album tidak valid." }, { status: 400 });
    }

    const album = await prisma.galleryAlbum.create({
      data: {
        workspaceId: workspace.id,
        name: parsed.data.name,
        albumType: parsed.data.albumType,
        description: parsed.data.description || null,
      },
      include: { photos: true },
    });

    return NextResponse.json({ album }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat album." }, { status: 500 });
  }
}
