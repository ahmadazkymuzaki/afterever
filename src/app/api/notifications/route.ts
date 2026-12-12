import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateWorkspaceAlerts } from "@/lib/alerts";

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    await generateWorkspaceAlerts(workspace.id);
    const notifications = await prisma.notification.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ notifications });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat notifikasi." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();

    if (body.markAll) {
      await prisma.notification.updateMany({
        where: { workspaceId: workspace.id, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
    } else if (body.id) {
      await prisma.notification.updateMany({
        where: { id: String(body.id), workspaceId: workspace.id },
        data: { isRead: true, readAt: new Date() },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui notifikasi." }, { status: 500 });
  }
}
