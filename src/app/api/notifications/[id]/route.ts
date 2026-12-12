import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    await prisma.notification.deleteMany({
      where: { id, workspaceId: workspace.id },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus notifikasi." }, { status: 500 });
  }
}
