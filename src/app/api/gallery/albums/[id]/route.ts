import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFilesByUrls } from "@/lib/storage";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.galleryAlbum.findFirst({
      where: { id, workspaceId: workspace.id },
      include: { photos: { select: { url: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Album tidak ditemukan." }, { status: 404 });
    }

    await prisma.galleryAlbum.delete({ where: { id: existing.id } });
    await deleteStoredFilesByUrls(workspace.id, [
      existing.coverUrl,
      ...existing.photos.map((p) => p.url),
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus album." }, { status: 500 });
  }
}
