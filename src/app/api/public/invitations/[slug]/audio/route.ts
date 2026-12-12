import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ALLOWED_AUDIO_MIMES,
  extractStoredFileIdFromUrl,
  storageProvider,
} from "@/lib/storage";

/**
 * Controlled streaming endpoint for published invitation personal audio uploads.
 * Private StoredFile records stay inaccessible on `/api/files/[id]` cross-tenant and `/api/public-media/[id]`,
 * and are streamed ONLY when the owning invitation is published, active, and enables background music.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const invitation = await prisma.invitation.findUnique({
      where: { slug },
      select: {
        workspaceId: true,
        isPublished: true,
        musicUrl: true,
        settings: { select: { enableMusic: true } },
        workspace: { select: { status: true } },
      },
    });

    if (
      !invitation ||
      !invitation.isPublished ||
      invitation.workspace.status === "SUSPENDED" ||
      !invitation.settings?.enableMusic
    ) {
      return NextResponse.json({ error: "Audio undangan tidak tersedia." }, { status: 404 });
    }

    const fileId = extractStoredFileIdFromUrl(invitation.musicUrl);
    if (!fileId) {
      return NextResponse.json({ error: "Audio undangan tidak ditemukan." }, { status: 404 });
    }

    const file = await prisma.storedFile.findFirst({
      where: { id: fileId, workspaceId: invitation.workspaceId },
    });
    if (!file || !ALLOWED_AUDIO_MIMES.has(file.mimeType)) {
      return NextResponse.json({ error: "Audio undangan tidak ditemukan." }, { status: 404 });
    }

    const buffer = await storageProvider.read(file.storageKey);
    const totalLength = buffer.byteLength;
    const rangeHeader = req.headers.get("range");

    if (rangeHeader && totalLength > 0) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), totalLength - 1) : totalLength - 1;
        if (
          Number.isInteger(start) &&
          Number.isInteger(end) &&
          start >= 0 &&
          start <= end &&
          end < totalLength
        ) {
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
              "Cache-Control": "private, max-age=300",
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
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Audio undangan tidak ditemukan." }, { status: 404 });
  }
}
