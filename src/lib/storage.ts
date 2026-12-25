import { IMAGE_VARIANT_WIDTHS, variantStorageKey } from "@/lib/media/image-variants";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const ALLOWED_DOC_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_AUDIO_MIMES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
]);

export const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

export const ALL_ALLOWED_MIMES = new Set([
  ...ALLOWED_IMAGE_MIMES,
  ...ALLOWED_DOC_MIMES,
  ...ALLOWED_AUDIO_MIMES,
  ...ALLOWED_VIDEO_MIMES,
]);

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/aac": ".aac",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

export class FileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileValidationError";
  }
}

export function getStorageRoot(): string {
  const configured = process.env.STORAGE_ROOT || "./storage";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

const MODULE_ALLOWED_MIMES: Record<string, Set<string>> = {
  PROFILE: ALLOWED_IMAGE_MIMES,
  MAHAR: ALLOWED_IMAGE_MIMES,
  SESERAHAN: ALLOWED_IMAGE_MIMES,
  OUTFIT: ALLOWED_IMAGE_MIMES,
  RING: ALLOWED_IMAGE_MIMES,
  MOODBOARD: ALLOWED_IMAGE_MIMES,
  DOCUMENT: ALLOWED_DOC_MIMES,
  VENDOR: ALLOWED_DOC_MIMES,
  INVITATION: new Set([...ALLOWED_IMAGE_MIMES, ...ALLOWED_AUDIO_MIMES]),
  GALLERY: new Set([...ALLOWED_IMAGE_MIMES, ...ALLOWED_VIDEO_MIMES]),
};

export function validateUploadFile(params: {
  mimeType: string;
  sizeBytes: number;
  module: string;
  limits?: {
    maxImageMb?: number;
    maxDocMb?: number;
    maxVideoMb?: number;
  };
}): { ext: string } {
  const { mimeType, sizeBytes, module, limits } = params;

  const moduleAllowlist = MODULE_ALLOWED_MIMES[module.toUpperCase()];
  if (!ALL_ALLOWED_MIMES.has(mimeType) || (moduleAllowlist && !moduleAllowlist.has(mimeType))) {
    throw new FileValidationError(
      `Tipe file "${mimeType}" tidak diizinkan untuk modul ${module}.`
    );
  }

  const isDocOrMedia =
    mimeType === "application/pdf" ||
    ALLOWED_AUDIO_MIMES.has(mimeType) ||
    ALLOWED_VIDEO_MIMES.has(mimeType);

  const maxImageMb = Math.max(1, limits?.maxImageMb ?? 5);
  const maxDocMb = Math.max(1, limits?.maxDocMb ?? 10);
  const maxVideoMb = Math.max(1, limits?.maxVideoMb ?? 25);

  const maxBytes =
    module === "GALLERY" && ALLOWED_VIDEO_MIMES.has(mimeType)
      ? maxVideoMb * 1024 * 1024
      : isDocOrMedia
        ? maxDocMb * 1024 * 1024
        : maxImageMb * 1024 * 1024;

  if (sizeBytes <= 0 || sizeBytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new FileValidationError(
      `Ukuran file harus antara 1 byte hingga ${maxMb} MB.`
    );
  }

  const ext = MIME_TO_EXT[mimeType] ?? ".bin";
  return { ext };
}

/**
 * Validates actual file header magic bytes against the declared MIME type
 * to block spoofed Content-Type uploads (e.g., HTML/JS disguised as image/jpeg).
 */
export function validateFileMagicBytes(buffer: Buffer, declaredMime: string): void {
  const matches = (() => {
    switch (declaredMime) {
      case "image/jpeg":
        return (
          buffer.length >= 3 &&
          buffer[0] === 0xff &&
          buffer[1] === 0xd8 &&
          buffer[2] === 0xff
        );
      case "image/png":
        return (
          buffer.length >= 8 &&
          buffer
            .subarray(0, 8)
            .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        );
      case "image/gif": {
        if (buffer.length < 6) return false;
        const head = buffer.subarray(0, 6).toString("ascii");
        return head === "GIF87a" || head === "GIF89a";
      }
      case "image/webp":
        return (
          buffer.length >= 12 &&
          buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
          buffer.subarray(8, 12).toString("ascii") === "WEBP"
        );
      case "application/pdf":
        return (
          buffer.length >= 5 &&
          buffer.subarray(0, 5).toString("ascii") === "%PDF-"
        );
      case "audio/wav":
        return (
          buffer.length >= 12 &&
          buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
          buffer.subarray(8, 12).toString("ascii") === "WAVE"
        );
      case "audio/ogg":
        return (
          buffer.length >= 4 &&
          buffer.subarray(0, 4).toString("ascii") === "OggS"
        );
      case "audio/mpeg":
      case "audio/mp3":
        return (
          buffer.length >= 3 &&
          (buffer.subarray(0, 3).toString("ascii") === "ID3" ||
            (buffer[0] === 0xff && (buffer[1]! & 0xe0) === 0xe0))
        );
      case "audio/mp4":
      case "audio/x-m4a":
        return (
          buffer.length >= 12 &&
          buffer.subarray(4, 8).toString("ascii") === "ftyp"
        );
      case "audio/aac":
        return (
          buffer.length >= 4 &&
          (buffer.subarray(0, 3).toString("ascii") === "ID3" ||
            (buffer[0] === 0xff && (buffer[1]! & 0xf6) === 0xf0) ||
            (buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp"))
        );
      case "video/mp4":
      case "video/quicktime":
        return (
          buffer.length >= 12 &&
          buffer.subarray(4, 8).toString("ascii") === "ftyp"
        );
      case "video/webm":
        return (
          buffer.length >= 4 &&
          buffer[0] === 0x1a &&
          buffer[1] === 0x45 &&
          buffer[2] === 0xdf &&
          buffer[3] === 0xa3
        );
      default:
        return false;
    }
  })();

  if (!matches) {
    throw new FileValidationError(
      "Isi file tidak cocok dengan tipe MIME yang dinyatakan."
    );
  }
}

export interface StorageProvider {
  save(params: {
    workspaceId: string;
    module: string;
    isPublic: boolean;
    buffer: Buffer;
    ext: string;
  }): Promise<{ storageKey: string }>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}

/**
 * Local private/public filesystem storage provider.
 * Structured with clean storage keys so it can later be swapped for an S3-compatible provider.
 */
export class LocalStorageProvider implements StorageProvider {
  private root: string;

  constructor(root = getStorageRoot()) {
    this.root = root;
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = storageKey.replace(/\\/g, "/").replace(/^\/+/, "");
    if (normalized.includes("..")) {
      throw new Error("Invalid storage key");
    }
    const resolvedRoot = path.resolve(this.root);
    const target = path.resolve(resolvedRoot, normalized);
    if (
      target !== resolvedRoot &&
      !target.startsWith(resolvedRoot + path.sep)
    ) {
      throw new Error("Path traversal blocked");
    }
    return target;
  }

  async save(params: {
    workspaceId: string;
    module: string;
    isPublic: boolean;
    buffer: Buffer;
    ext: string;
  }): Promise<{ storageKey: string }> {
    const scope = params.isPublic ? "public" : "private";
    const safeModule = params.module.toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const fileName = `${crypto.randomUUID()}${params.ext}`;
    const storageKey = `${scope}/${params.workspaceId}/${safeModule}/${fileName}`;
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, params.buffer);
    return { storageKey };
  }

  async read(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    return fs.readFile(targetPath);
  }

  /** Writes a derived file (e.g. a resized variant) at an exact key inside the storage root. */
  async writeAt(storageKey: string, buffer: Buffer): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);
  }

  async delete(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.unlink(targetPath).catch(() => {});
  }
}

export const storageProvider = new LocalStorageProvider();

export function extractStoredFileIdFromUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  const match = url.trim().match(/^\/api\/(?:files|public-media)\/([a-zA-Z0-9_-]+)$/);
  return match?.[1] ?? null;
}

/**
 * Removes a StoredFile DB record belonging to the given workspace and deletes
 * its physical file from disk if the URL references `/api/files/<id>` or `/api/public-media/<id>`.
 */
export async function deleteStoredFileByUrl(
  workspaceId: string,
  url: string | null | undefined
): Promise<boolean> {
  const fileId = extractStoredFileIdFromUrl(url);
  if (!fileId) return false;

  const stored = await prisma.storedFile.findFirst({
    where: { id: fileId, workspaceId },
  });
  if (!stored) return false;

  await prisma.storedFile.delete({ where: { id: stored.id } }).catch(() => {});
  await storageProvider.delete(stored.storageKey);
  // Resized WebP variants generated for /api/public-media/<id>?w=…
  await Promise.all(IMAGE_VARIANT_WIDTHS.map((w) => storageProvider.delete(variantStorageKey(stored.storageKey, w))));
  return true;
}

export async function deleteStoredFilesByUrls(
  workspaceId: string,
  urls: Array<string | null | undefined>
): Promise<number> {
  let deleted = 0;
  for (const url of urls) {
    if (await deleteStoredFileByUrl(workspaceId, url)) {
      deleted += 1;
    }
  }
  return deleted;
}
