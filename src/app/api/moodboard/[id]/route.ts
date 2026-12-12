import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFileByUrl } from "@/lib/storage";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.moodboardItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item moodboard tidak ditemukan." }, { status: 404 });
    }

    await prisma.moodboardItem.delete({ where: { id: existing.id } });
    await deleteStoredFileByUrl(workspace.id, existing.imageUrl);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus item." }, { status: 500 });
  }
}
