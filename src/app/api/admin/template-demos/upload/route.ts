import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdminApi, logPlatformAudit } from "@/lib/admin-auth";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { getSettingNumber } from "@/lib/settings/service";
import {
  ALLOWED_IMAGE_MIMES,
  FileValidationError,
  storageProvider,
  validateFileMagicBytes,
  validateUploadFile,
} from "@/lib/storage";

export async function POST(req: NextRequest) {
  let savedStorageKey: string | null = null;
  try {
    const { user } = await requireSuperAdminApi();

    const limit = checkRateLimit(`admin-demo-upload:${user.id}`, 180, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak unggahan. Silakan tunggu beberapa saat." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File gambar tidak ditemukan dalam permintaan." },
        { status: 400 }
      );
    }

    if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
      return NextResponse.json(
        { error: "Hanya file gambar (JPG, PNG, WebP, GIF) yang diizinkan untuk foto demo." },
        { status: 400 }
      );
    }

    const maxImageMb = Math.max(8, await getSettingNumber("storage_max_image_mb", 10));

    const { ext } = validateUploadFile({
      mimeType: file.type,
      sizeBytes: file.size,
      module: "INVITATION",
      limits: { maxImageMb },
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const actualSize = buffer.byteLength;

    validateUploadFile({
      mimeType: file.type,
      sizeBytes: actualSize,
      module: "INVITATION",
      limits: { maxImageMb },
    });

    validateFileMagicBytes(buffer, file.type);

    const { storageKey } = await storageProvider.save({
      workspaceId: "platform",
      module: "demo-media",
      isPublic: true,
      buffer,
      ext,
    });
    savedStorageKey = storageKey;

    const safeOriginalName =
      file.name
        .replace(/[\u0000-\u001f\u007f\\/]/g, "_")
        .trim()
        .slice(0, 200) || `demo${ext}`;

    const asset = await prisma.platformDemoAsset.create({
      data: {
        uploadedById: user.id,
        originalName: safeOriginalName,
        storageKey,
        mimeType: file.type,
        sizeBytes: actualSize,
      },
    });
    savedStorageKey = null;

    const url = `/api/demo-media/${asset.id}`;

    await logPlatformAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "UPLOAD_TEMPLATE_DEMO_ASSET",
      targetType: "PlatformDemoAsset",
      targetId: asset.id,
      summary: `Mengunggah foto demo platform "${safeOriginalName}" (${Math.round(actualSize / 1024)} KB)`,
      metadata: {
        assetId: asset.id,
        originalName: safeOriginalName,
        mimeType: asset.mimeType,
        sizeBytes: actualSize,
      },
      ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });

    return NextResponse.json(
      {
        id: asset.id,
        url,
        originalName: asset.originalName,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
      },
      { status: 201 }
    );
  } catch (err) {
    if (savedStorageKey) {
      await storageProvider.delete(savedStorageKey).catch(() => {});
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof FileValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("[Admin Demo Upload] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengunggah foto demo." },
      { status: 500 }
    );
  }
}
