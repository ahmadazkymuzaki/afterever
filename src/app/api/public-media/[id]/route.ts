import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { storageProvider } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const file = await prisma.storedFile.findUnique({
      where: { id },
    });

    if (!file || !file.isPublic) {
      return NextResponse.json({ error: "Media tidak tersedia." }, { status: 404 });
    }

    const buffer = await storageProvider.read(file.storageKey);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(buffer.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Media tidak ditemukan." }, { status: 404 });
  }
}
