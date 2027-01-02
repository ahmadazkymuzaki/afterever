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
 * Serves Super Admin-uploaded template demo photos stored in `STORAGE_ROOT`
 * (completely outside `/public`). Supports `?w=480|960|1600` WebP variants cached on disk.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const asset = await prisma.platformDemoAsset.findUnique({
      where: { id },
    });

    if (!asset) {
      return NextResponse.json({ error: "Media demo tidak tersedia." }, { status: 404 });
    }

    const w = Number(req.nextUrl.searchParams.get("w"));
    if (isVariantWidth(w) && RESIZABLE.has(asset.mimeType)) {
      const key = variantStorageKey(asset.storageKey, w);
      try {
        return mediaResponse(await storageProvider.read(key), "image/webp");
      } catch {
        // Variant not cached yet
      }
      try {
        const sharp = (await import("sharp")).default;
        const original = await storageProvider.read(asset.storageKey);
        const variant = await sharp(original, { limitInputPixels: 60_000_000 })
          .rotate()
          .resize({ width: w, withoutEnlargement: true })
          .webp({ quality: w >= 1600 ? 78 : 80 })
          .toBuffer();
        await storageProvider.writeAt(key, variant).catch(() => {});
        return mediaResponse(variant, "image/webp");
      } catch {
        // Fall back to original buffer
      }
    }

    const buffer = await storageProvider.read(asset.storageKey);
    return mediaResponse(buffer, asset.mimeType);
  } catch {
    return NextResponse.json({ error: "Media demo tidak ditemukan." }, { status: 404 });
  }
}
