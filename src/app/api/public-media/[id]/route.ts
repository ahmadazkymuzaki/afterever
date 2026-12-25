import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { storageProvider } from "@/lib/storage";
import { isVariantWidth, variantStorageKey } from "@/lib/media/image-variants";

const RESIZABLE = new Set(["image/jpeg", "image/png", "image/webp"]);

function mediaResponse(buffer: Buffer, mimeType: string) {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(buffer.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

/**
 * Serves public media. `?w=480|960|1600` returns a WebP copy of an image at that width
 * (made on first request and cached next to the original, which is never changed).
 */
export async function GET(
  req: NextRequest,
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

    const w = Number(req.nextUrl.searchParams.get("w"));
    if (isVariantWidth(w) && RESIZABLE.has(file.mimeType)) {
      const key = variantStorageKey(file.storageKey, w);
      try {
        return mediaResponse(await storageProvider.read(key), "image/webp");
      } catch {
        // Not generated yet.
      }
      try {
        const sharp = (await import("sharp")).default;
        const original = await storageProvider.read(file.storageKey);
        const variant = await sharp(original, { limitInputPixels: 60_000_000 })
          .rotate()
          .resize({ width: w, withoutEnlargement: true })
          .webp({ quality: w >= 1600 ? 76 : 78 })
          .toBuffer();
        await storageProvider.writeAt(key, variant).catch(() => {});
        return mediaResponse(variant, "image/webp");
      } catch {
        // Fall back to the original below.
      }
    }

    const buffer = await storageProvider.read(file.storageKey);
    return mediaResponse(buffer, file.mimeType);
  } catch {
    return NextResponse.json({ error: "Media tidak ditemukan." }, { status: 404 });
  }
}
