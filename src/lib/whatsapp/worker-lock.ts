import fs from "fs/promises";
import path from "path";
import { getStorageRoot } from "@/lib/storage";

interface LockPayload {
  ownerId: string;
  pid: number;
  updatedAt: number;
}

export function getGatewayLockFilePath(sessionId = "platform-default"): string {
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, "") || "platform-default";
  return path.resolve(
    getStorageRoot(),
    "private",
    "whatsapp-gateway",
    `${safeId}.lock`
  );
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    // EPERM means process exists but owned by another user
    return code === "EPERM";
  }
}

async function tryWriteExclusiveLock(
  lockFilePath: string,
  ownerId: string
): Promise<boolean> {
  const dir = path.dirname(lockFilePath);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  await fs.chmod(dir, 0o700).catch(() => {});

  const payload: LockPayload = {
    ownerId,
    pid: process.pid,
    updatedAt: Date.now(),
  };

  let handle: fs.FileHandle | null = null;
  try {
    handle = await fs.open(lockFilePath, "wx", 0o600);
    await handle.writeFile(JSON.stringify(payload), "utf8");
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "EEXIST") {
      return false;
    }
    throw err;
  } finally {
    await handle?.close().catch(() => {});
  }
}

/**
 * Acquires an exclusive OS-level lock file using `wx` (O_CREAT | O_EXCL).
 * Reclaims stale lock only if TTL elapsed or owning PID is dead.
 */
export async function acquireExclusiveFileLock(
  lockFilePath: string,
  ownerId: string,
  ttlMs = 45_000
): Promise<boolean> {
  if (await tryWriteExclusiveLock(lockFilePath, ownerId)) {
    return true;
  }

  try {
    const raw = await fs.readFile(lockFilePath, "utf8");
    const existing = JSON.parse(raw) as Partial<LockPayload>;
    if (existing.ownerId === ownerId) {
      await fs.writeFile(
        lockFilePath,
        JSON.stringify({ ownerId, pid: process.pid, updatedAt: Date.now() }),
        { encoding: "utf8", mode: 0o600 }
      );
      return true;
    }

    const expired =
      typeof existing.updatedAt !== "number" ||
      Date.now() - existing.updatedAt > ttlMs;
    const deadPid =
      typeof existing.pid === "number" ? !isPidAlive(existing.pid) : true;

    if (expired || deadPid) {
      await fs.unlink(lockFilePath).catch(() => {});
      return tryWriteExclusiveLock(lockFilePath, ownerId);
    }

    return false;
  } catch {
    return false;
  }
}

export async function refreshExclusiveFileLock(
  lockFilePath: string,
  ownerId: string
): Promise<boolean> {
  try {
    const raw = await fs.readFile(lockFilePath, "utf8");
    const existing = JSON.parse(raw) as Partial<LockPayload>;
    if (existing.ownerId !== ownerId) {
      return false;
    }
    await fs.writeFile(
      lockFilePath,
      JSON.stringify({ ownerId, pid: process.pid, updatedAt: Date.now() }),
      { encoding: "utf8", mode: 0o600 }
    );
    return true;
  } catch {
    return false;
  }
}

export async function releaseExclusiveFileLock(
  lockFilePath: string,
  ownerId: string
): Promise<void> {
  try {
    const raw = await fs.readFile(lockFilePath, "utf8");
    const existing = JSON.parse(raw) as Partial<LockPayload>;
    if (existing.ownerId === ownerId) {
      await fs.unlink(lockFilePath).catch(() => {});
    }
  } catch {
    // already deleted
  }
}
