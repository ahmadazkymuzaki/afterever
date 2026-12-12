import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceApi, AuthError, AuthorizationError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security-log";
import { storageProvider } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;

    const file = await prisma.storedFile.findUnique({
      where: { id },
    });

    if (!file) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
    }

    if (file.workspaceId !== workspace.id) {
      logSecurityEvent({
        level: "warn",
        category: "ACCESS_CONTROL",
        event: "CROSS_TENANT_FILE_DENIED",
        workspaceId: workspace.id,
        path: `/api/files/${id}`,
        status: 403,
      });
      return NextResponse.json(
        { error: "Anda tidak memiliki akses ke file ini." },
        { status: 403 }
      );
    }

    const buffer = await storageProvider.read(file.storageKey);
    const totalLength = buffer.byteLength;
    const rangeHeader = req.headers.get("range");

    if (rangeHeader && totalLength > 0) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), totalLength - 1) : totalLength - 1;
        if (Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start <= end && end < totalLength) {
          const chunk = buffer.subarray(start, end + 1);
          return new NextResponse(new Uint8Array(chunk), {
            status: 206,
            headers: {
              "Content-Type": file.mimeType,
              "Content-Range": `bytes ${start}-${end}/${totalLength}`,
              "Accept-Ranges": "bytes",
              "Content-Length": String(chunk.byteLength),
              "X-Content-Type-Options": "nosniff",
              "Content-Security-Policy": "default-src 'none'; sandbox",
              "Cache-Control": "private, max-age=3600",
            },
          });
        }
      }
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Accept-Ranges": "bytes",
        "Content-Length": String(totalLength),
        "Content-Disposition": `inline; filename="${encodeURIComponent(file.originalName)}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[File GET] Error:", err);
    return NextResponse.json({ error: "Gagal membaca file." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;

    const file = await prisma.storedFile.findUnique({
      where: { id },
    });

    if (!file) {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
    }

    if (file.workspaceId !== workspace.id) {
      logSecurityEvent({
        level: "warn",
        category: "ACCESS_CONTROL",
        event: "CROSS_TENANT_FILE_DELETE_DENIED",
        workspaceId: workspace.id,
        path: `/api/files/${id}`,
        status: 403,
      });
      return NextResponse.json(
        { error: "Anda tidak memiliki akses untuk menghapus file ini." },
        { status: 403 }
      );
    }

    await prisma.storedFile.delete({ where: { id: file.id } });
    await storageProvider.delete(file.storageKey);

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[File DELETE] Error:", err);
    return NextResponse.json({ error: "Gagal menghapus file." }, { status: 500 });
  }
}
