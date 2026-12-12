import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFileByUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const schema = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL media tidak valid.",
    }),
  mediaType: z.enum(["PREWEDDING", "GALLERY"]).default("GALLERY"),
  caption: z.string().trim().max(200).nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const invitation = await prisma.invitation.findUnique({
      where: { workspaceId: workspace.id },
    });
    if (!invitation) {
      return NextResponse.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data media tidak valid." }, { status: 400 });
    }

    const media = await prisma.invitationMedia.create({
      data: {
        invitationId: invitation.id,
        url: parsed.data.url,
        mediaType: parsed.data.mediaType,
        caption: parsed.data.caption || null,
      },
    });

    return NextResponse.json({ media }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah media." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID media wajib diisi." }, { status: 400 });
    }

    const invitation = await prisma.invitation.findUnique({
      where: { workspaceId: workspace.id },
      select: { id: true },
    });
    if (!invitation) {
      return NextResponse.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
    }

    const existing = await prisma.invitationMedia.findFirst({
      where: { id, invitationId: invitation.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Media tidak ditemukan." }, { status: 404 });
    }

    await prisma.invitationMedia.delete({ where: { id: existing.id } });
    await deleteStoredFileByUrl(workspace.id, existing.url);

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus media." }, { status: 500 });
  }
}
