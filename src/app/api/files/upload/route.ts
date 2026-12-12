import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceApi, AuthError, AuthorizationError } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireStorageCapacity,
} from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { logSecurityEvent } from "@/lib/security-log";
import { getSettingNumber } from "@/lib/settings/service";
import {
  ALLOWED_AUDIO_MIMES,
  FileValidationError,
  storageProvider,
  validateFileMagicBytes,
  validateUploadFile,
} from "@/lib/storage";

const ALLOWED_MODULES = new Set([
  "PROFILE",
  "MAHAR",
  "SESERAHAN",
  "VENDOR",
  "INVITATION",
  "DOCUMENT",
  "OUTFIT",
  "RING",
  "MOODBOARD",
  "GALLERY",
]);

export async function POST(req: NextRequest) {
  let savedStorageKey: string | null = null;
  let activeWorkspaceId: string | null = null;
  try {
    const { user, workspace } = await requireWorkspaceApi();
    activeWorkspaceId = workspace.id;

    const limit = checkRateLimit(`upload:${workspace.id}`, 60, 15 * 60 * 1000);
    if (!limit.allowed) {
      logSecurityEvent({
        level: "warn",
        category: "RATE_LIMIT",
        event: "UPLOAD_RATE_LIMITED",
        actorId: user.id,
        workspaceId: workspace.id,
        path: "/api/files/upload",
        status: 429,
      });
      return NextResponse.json(
        { error: "Terlalu banyak unggahan file. Silakan tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const formData = await req.formData();

    const file = formData.get("file");
    const rawModule = String(formData.get("module") ?? "GENERAL").toUpperCase();
    const uploadModule = ALLOWED_MODULES.has(rawModule) ? rawModule : "GALLERY";
    const isAudioUpload = file instanceof File && ALLOWED_AUDIO_MIMES.has(file.type);
    // Personal uploaded music must always be stored privately per workspace (never in public media store)
    const isPublic =
      !isAudioUpload &&
      String(formData.get("isPublic") ?? "false") === "true" &&
      uploadModule === "INVITATION";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File tidak ditemukan dalam permintaan." },
        { status: 400 }
      );
    }

    const [maxImageMb, maxDocMb, maxVideoMb] = await Promise.all([
      getSettingNumber("storage_max_image_mb", 5),
      getSettingNumber("storage_max_doc_mb", 10),
      getSettingNumber("storage_max_video_mb", 25),
    ]);

    // Validate MIME and declared size BEFORE reading full file into memory
    const { ext } = validateUploadFile({
      mimeType: file.type,
      sizeBytes: file.size,
      module: uploadModule,
      limits: { maxImageMb, maxDocMb, maxVideoMb },
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const actualSize = buffer.byteLength;

    validateUploadFile({
      mimeType: file.type,
      sizeBytes: actualSize,
      module: uploadModule,
      limits: { maxImageMb, maxDocMb, maxVideoMb },
    });

    validateFileMagicBytes(buffer, file.type);

    const entSummary = await requireStorageCapacity(workspace.id, actualSize);
    const maxStorageMb = entSummary.limits.maxStorageMb;

    const { storageKey } = await storageProvider.save({
      workspaceId: workspace.id,
      module: uploadModule,
      isPublic,
      buffer,
      ext,
    });
    savedStorageKey = storageKey;

    const safeOriginalName =
      file.name
        .replace(/[\u0000-\u001f\u007f\\/]/g, "_")
        .trim()
        .slice(0, 200) || `file${ext}`;

    const stored = await prisma.$transaction(async (tx) => {
      const created = await tx.storedFile.create({
        data: {
          workspaceId: workspace.id,
          uploadedById: user.id,
          module: uploadModule,
          originalName: safeOriginalName,
          storageKey,
          mimeType: file.type,
          sizeBytes: actualSize,
          isPublic,
        },
      });

      if (maxStorageMb >= 0) {
        const agg = await tx.storedFile.aggregate({
          where: { workspaceId: workspace.id },
          _sum: { sizeBytes: true },
        });
        const totalBytes = agg._sum.sizeBytes ?? 0;
        if (totalBytes > maxStorageMb * 1024 * 1024) {
          throw new EntitlementError(
            `Kuota penyimpanan ${maxStorageMb} MB untuk paket ${entSummary.effectivePlan.name} tidak mencukupi. Upgrade paket untuk memperluas penyimpanan.`,
            FEATURE_KEYS.MAX_STORAGE_MB
          );
        }
      }

      return created;
    });
    savedStorageKey = null;

    const url = isPublic ? `/api/public-media/${stored.id}` : `/api/files/${stored.id}`;

    return NextResponse.json(
      {
        id: stored.id,
        url,
        originalName: stored.originalName,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        isPublic: stored.isPublic,
      },
      { status: 201 }
    );
  } catch (err) {
    if (savedStorageKey) {
      await storageProvider.delete(savedStorageKey).catch(() => {});
    }
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof FileValidationError) {
      logSecurityEvent({
        level: "warn",
        category: "UPLOAD",
        event: "UPLOAD_VALIDATION_REJECTED",
        workspaceId: activeWorkspaceId,
        path: "/api/files/upload",
        status: 400,
        detail: { reason: err.message },
      });
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("[Upload] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengunggah file." },
      { status: 500 }
    );
  }
}
