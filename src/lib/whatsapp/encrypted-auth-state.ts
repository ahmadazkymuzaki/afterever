import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { decryptSecret, encryptSecret } from "@/lib/settings/crypto";
import { getStorageRoot } from "@/lib/storage";

export class SessionDecryptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionDecryptionError";
  }
}

export interface EncryptedAuthStateDeps {
  initAuthCreds: () => Record<string, unknown>;
  BufferJSON: {
    replacer: (key: string, value: unknown) => unknown;
    reviver: (key: string, value: unknown) => unknown;
  };
  protoAppStateSyncKeyDataFromObject?: (obj: Record<string, unknown>) => unknown;
}

const fileLocks = new Map<string, Promise<unknown>>();

function runLocked<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
  const prev = fileLocks.get(lockKey) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  fileLocks.set(lockKey, next);
  return next.finally(() => {
    if (fileLocks.get(lockKey) === next) {
      fileLocks.delete(lockKey);
    }
  });
}

/**
 * Waits for all queued encrypted auth file read/write/delete operations to complete.
 */
export async function flushPendingAuthWrites(): Promise<void> {
  while (fileLocks.size > 0) {
    const pending = Array.from(fileLocks.values());
    await Promise.allSettled(pending);
  }
}

export function getWhatsAppGatewaySessionDir(
  sessionId = "platform-default"
): string {
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, "") || "platform-default";
  return path.resolve(
    getStorageRoot(),
    "private",
    "whatsapp-gateway",
    safeId
  );
}

export async function hasStoredEncryptedSession(
  sessionDir = getWhatsAppGatewaySessionDir()
): Promise<boolean> {
  try {
    await fs.access(path.join(sessionDir, "creds.json.enc"));
    return true;
  } catch {
    return false;
  }
}

function safeKeyFileName(type: string, id: string): string {
  const encodedType = encodeURIComponent(type).replace(/%/g, "_");
  const encodedId = Buffer.from(id, "utf8").toString("base64url");
  return `${encodedType}__${encodedId}.json.enc`;
}

async function ensurePrivateSessionDir(sessionDir: string): Promise<void> {
  await fs.mkdir(sessionDir, { recursive: true, mode: 0o700 });
  await fs.chmod(sessionDir, 0o700).catch(() => {});
}

async function atomicWriteEncrypted(
  filePath: string,
  plaintextJson: string
): Promise<void> {
  const dir = path.dirname(filePath);
  await ensurePrivateSessionDir(dir);
  const encrypted = encryptSecret(plaintextJson);
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, encrypted, { encoding: "utf8", mode: 0o600 });
  await fs.rename(tmpPath, filePath);
}

async function readEncryptedStrict(
  filePath: string
): Promise<{ exists: false; data: null } | { exists: true; data: string }> {
  let raw: string;
  try {
    raw = await fs.readFile(filePath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      return { exists: false, data: null };
    }
    throw new SessionDecryptionError(
      `Gagal membaca file sesi terenkripsi (${code || "IO_ERROR"}). Sesi dipertahankan dan tidak ditimpa.`
    );
  }

  if (!raw.trim()) {
    throw new SessionDecryptionError(
      "File sesi terenkripsi kosong/korup. Proses dihentikan tanpa menimpa data sesi."
    );
  }

  try {
    return { exists: true, data: decryptSecret(raw.trim()) };
  } catch (err) {
    throw new SessionDecryptionError(
      err instanceof Error
        ? err.message
        : "Gagal mendekripsi kredensial sesi Baileys."
    );
  }
}

/**
 * Baileys-compatible AuthState backed by AES-256-GCM encrypted files
 * inside non-public server storage (`STORAGE_ROOT/private/whatsapp-gateway/...`).
 * Distinguishes ENOENT from decryption/IO failures so valid existing sessions
 * are never silently overwritten.
 */
export async function useEncryptedFileAuthState(
  sessionDir: string,
  deps: EncryptedAuthStateDeps
) {
  await ensurePrivateSessionDir(sessionDir);
  const credsPath = path.join(sessionDir, "creds.json.enc");

  const writeData = (fileName: string, data: unknown) => {
    const target = path.join(sessionDir, fileName);
    return runLocked(target, async () => {
      const json = JSON.stringify(data, deps.BufferJSON.replacer);
      await atomicWriteEncrypted(target, json);
    });
  };

  const readData = async (fileName: string, strict = true) => {
    const target = path.join(sessionDir, fileName);
    return runLocked(target, async () => {
      const res = await readEncryptedStrict(target);
      if (!res.exists) return null;
      try {
        return JSON.parse(res.data, deps.BufferJSON.reviver);
      } catch {
        if (strict) {
          throw new SessionDecryptionError(
            "Format JSON sesi terenkripsi rusak; proses dihentikan tanpa menimpa file sesi."
          );
        }
        return null;
      }
    });
  };

  const removeData = (fileName: string) => {
    const target = path.join(sessionDir, fileName);
    return runLocked(target, async () => {
      try {
        const stat = await fs.stat(target);
        if (stat.size > 0) {
          await fs.writeFile(target, Buffer.alloc(stat.size, 0));
        }
        await fs.unlink(target);
      } catch {
        // file already gone
      }
    });
  };

  // Strict read on creds.json.enc: throw SessionDecryptionError if present & unreadable/wrong key!
  const loadedCreds = (await readData("creds.json.enc", true)) as Record<
    string,
    unknown
  > | null;
  const creds = loadedCreds ?? deps.initAuthCreds();

  if (!loadedCreds) {
    await atomicWriteEncrypted(
      credsPath,
      JSON.stringify(creds, deps.BufferJSON.replacer)
    );
  }

  return {
    state: {
      creds,
      keys: {
        get: async <T extends string>(type: T, ids: string[]) => {
          const out: Record<string, unknown> = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(safeKeyFileName(type, id), true);
              if (
                type === "app-state-sync-key" &&
                value &&
                deps.protoAppStateSyncKeyDataFromObject
              ) {
                value = deps.protoAppStateSyncKeyDataFromObject(
                  value as Record<string, unknown>
                );
              }
              if (value !== null && value !== undefined) {
                out[id] = value;
              }
            })
          );
          return out;
        },
        set: async (data: Record<string, Record<string, unknown | null | undefined>>) => {
          const tasks: Promise<void>[] = [];
          for (const category of Object.keys(data)) {
            const entries = data[category] ?? {};
            for (const id of Object.keys(entries)) {
              const value = entries[id];
              const fileName = safeKeyFileName(category, id);
              tasks.push(
                value !== null && value !== undefined
                  ? writeData(fileName, value)
                  : removeData(fileName)
              );
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: async () => {
      await writeData("creds.json.enc", creds);
    },
  };
}

/**
 * Securely overwrites and deletes all encrypted Baileys session files on logout or disconnect.
 */
export async function clearEncryptedAuthState(
  sessionDir = getWhatsAppGatewaySessionDir()
): Promise<void> {
  await flushPendingAuthWrites();
  try {
    const entries = await fs.readdir(sessionDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(sessionDir, entry.name);
      if (entry.isFile()) {
        try {
          const stat = await fs.stat(fullPath);
          if (stat.size > 0) {
            await fs.writeFile(fullPath, Buffer.alloc(stat.size, 0));
          }
          await fs.unlink(fullPath);
        } catch {
          // ignore
        }
      }
    }
    await fs.rm(sessionDir, { recursive: true, force: true });
  } catch {
    // directory may not exist yet
  }
}
