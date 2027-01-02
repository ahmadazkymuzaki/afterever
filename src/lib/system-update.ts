import { execFile, spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

/**
 * Self-update for Super Admin: compares the deployed git checkout with its GitHub remote
 * and runs deploy/update.sh (pull → npm ci → prisma migrate deploy → build → pm2 reload).
 *
 * Every git call uses fixed arguments via execFile (no shell, no user input).
 */

const execFileAsync = promisify(execFile);
const APP_DIR = process.cwd();
const STATE_DIR = path.join(APP_DIR, "storage", "system-update");
const STATUS_FILE = path.join(STATE_DIR, "status.json");
const LOG_FILE = path.join(STATE_DIR, "update.log");
const UPDATE_SCRIPT = path.join(APP_DIR, "deploy", "update.sh");
const REMOTE = "origin";
/** A run that has not written status for this long is treated as dead (e.g. server rebooted). */
const STALE_RUN_MS = 45 * 60 * 1000;

export class SystemUpdateError extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
  }
}

async function git(args: string[], timeoutMs = 20_000): Promise<string> {
  const { stdout } = await execFileAsync("git", ["-c", "core.fileMode=false", ...args], {
    cwd: APP_DIR,
    timeout: timeoutMs,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    maxBuffer: 1024 * 1024,
  });
  return stdout.trim();
}

export interface CommitInfo {
  hash: string;
  shortHash: string;
  subject: string;
  author: string;
  date: string;
}

function parseLog(out: string): CommitInfo[] {
  if (!out) return [];
  return out.split("\n").map((line) => {
    const [hash = "", author = "", date = "", ...subject] = line.split("\u001f");
    return { hash, shortHash: hash.slice(0, 7), author, date, subject: subject.join("\u001f") };
  });
}
const LOG_FORMAT = "--pretty=format:%H%x1f%an%x1f%cI%x1f%s";

export interface VersionInfo {
  available: boolean;
  reason?: string;
  branch?: string;
  remoteUrl?: string;
  current?: CommitInfo;
  dirtyFiles?: string[];
  appVersion?: string;
}

/** Strips credentials an operator may have embedded in the remote URL before showing it. */
function sanitizeRemoteUrl(url: string): string {
  return url.replace(/\/\/[^@/]+@/, "//");
}

export async function getVersionInfo(): Promise<VersionInfo> {
  let appVersion: string | undefined;
  try {
    const pkg = JSON.parse(await fs.readFile(path.join(APP_DIR, "package.json"), "utf8")) as { version?: string };
    appVersion = pkg.version;
  } catch {
    // ignore
  }
  try {
    await git(["rev-parse", "--is-inside-work-tree"]);
  } catch {
    return {
      available: false,
      appVersion,
      reason: "Folder aplikasi belum berupa repository git. Deploy dengan `git clone` agar fitur update aktif.",
    };
  }
  const [branch, remoteUrl, current, status] = await Promise.all([
    git(["rev-parse", "--abbrev-ref", "HEAD"]),
    git(["remote", "get-url", REMOTE]).catch(() => ""),
    git(["log", "-1", LOG_FORMAT]).catch(() => ""),
    git(["status", "--porcelain", "--untracked-files=no"]),
  ]);
  if (!remoteUrl) {
    return {
      available: false,
      appVersion,
      branch,
      reason: `Remote "${REMOTE}" belum diatur. Jalankan: git remote add origin <url-repo-github>`,
    };
  }
  return {
    available: true,
    appVersion,
    branch,
    remoteUrl: sanitizeRemoteUrl(remoteUrl),
    current: parseLog(current)[0],
    dirtyFiles: status ? status.split("\n").map((l) => l.slice(3)) : [],
  };
}

export interface UpdateCheckResult {
  checkedAt: string;
  branch: string;
  behind: number;
  ahead: number;
  incoming: CommitInfo[];
  latestRemote?: CommitInfo;
  dirtyFiles: string[];
  canUpdate: boolean;
  blockedReason?: string;
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  const info = await getVersionInfo();
  if (!info.available || !info.branch) {
    throw new SystemUpdateError(info.reason || "Fitur update tidak tersedia.", 409);
  }
  const branch = info.branch;
  if (branch === "HEAD") {
    throw new SystemUpdateError("Checkout sedang dalam mode detached HEAD. Pindah ke branch terlebih dahulu.", 409);
  }
  try {
    await git(["fetch", "--quiet", REMOTE, branch], 60_000);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/couldn't find remote ref/i.test(msg)) {
      throw new SystemUpdateError(
        `Branch "${branch}" belum ada di GitHub. Push kode ke ${REMOTE}/${branch} terlebih dahulu.`,
        409
      );
    }
    throw new SystemUpdateError(
      `Gagal menghubungi GitHub (${REMOTE}/${branch}). Periksa koneksi internet dan akses repository server. ${msg.split("\n").slice(-2).join(" ")}`.trim(),
      502
    );
  }
  const upstream = `${REMOTE}/${branch}`;
  const counts = await git(["rev-list", "--left-right", "--count", `HEAD...${upstream}`]);
  const [aheadStr = "0", behindStr = "0"] = counts.split(/\s+/);
  const ahead = Number(aheadStr) || 0;
  const behind = Number(behindStr) || 0;
  const [incomingRaw, latestRaw] = await Promise.all([
    behind > 0 ? git(["log", `HEAD..${upstream}`, "-n", "30", LOG_FORMAT]) : Promise.resolve(""),
    git(["log", "-1", upstream, LOG_FORMAT]).catch(() => ""),
  ]);
  const dirtyFiles = info.dirtyFiles ?? [];

  let blockedReason: string | undefined;
  if (behind === 0) blockedReason = "Aplikasi sudah versi terbaru.";
  else if (ahead > 0)
    blockedReason = `Server memiliki ${ahead} commit lokal yang tidak ada di GitHub. Update otomatis (fast-forward) tidak bisa dilakukan.`;
  else if (dirtyFiles.length > 0)
    blockedReason = "Ada file yang diubah langsung di server. Commit atau kembalikan perubahan tersebut sebelum update.";

  return {
    checkedAt: new Date().toISOString(),
    branch,
    behind,
    ahead,
    incoming: parseLog(incomingRaw),
    latestRemote: parseLog(latestRaw)[0],
    dirtyFiles,
    canUpdate: !blockedReason,
    blockedReason,
  };
}

export interface UpdateRunStatus {
  state: "idle" | "running" | "success" | "failed";
  step?: string;
  message?: string;
  startedAt?: string;
  finishedAt?: string;
  fromCommit?: string;
  toCommit?: string;
  branch?: string;
  logTail?: string;
}

export async function getUpdateRunStatus(logLines = 80): Promise<UpdateRunStatus> {
  let status: UpdateRunStatus = { state: "idle" };
  try {
    const [raw, stat] = await Promise.all([fs.readFile(STATUS_FILE, "utf8"), fs.stat(STATUS_FILE)]);
    status = JSON.parse(raw) as UpdateRunStatus;
    if (status.state === "running" && Date.now() - stat.mtimeMs > STALE_RUN_MS) {
      status = { ...status, state: "failed", message: "Proses update berhenti tanpa laporan (kemungkinan server restart). Lihat log." };
    }
  } catch {
    // no run yet
  }
  try {
    const log = await fs.readFile(LOG_FILE, "utf8");
    status.logTail = log.split("\n").slice(-logLines).join("\n");
  } catch {
    // no log yet
  }
  return status;
}

export async function startUpdate(): Promise<UpdateRunStatus> {
  const current = await getUpdateRunStatus(0);
  if (current.state === "running") {
    throw new SystemUpdateError("Update sedang berjalan.", 409);
  }
  const check = await checkForUpdates();
  if (!check.canUpdate) {
    throw new SystemUpdateError(check.blockedReason || "Update tidak dapat dijalankan.", 409);
  }
  try {
    await fs.access(UPDATE_SCRIPT);
  } catch {
    throw new SystemUpdateError("Skrip deploy/update.sh tidak ditemukan di server.", 500);
  }

  await fs.mkdir(STATE_DIR, { recursive: true });
  const initial: UpdateRunStatus = {
    state: "running",
    step: "Menyiapkan update",
    message: "",
    startedAt: new Date().toISOString(),
    branch: check.branch,
    fromCommit: (await git(["rev-parse", "HEAD"])) || undefined,
  };
  await fs.writeFile(STATUS_FILE, JSON.stringify(initial));
  await fs.writeFile(LOG_FILE, "Menyiapkan update...\n");

  // Double-fork via setsid/nohup so the script is re-parented away from this server process:
  // `pm2 reload` kills the web process tree, and the update must survive that.
  const launcher =
    'if command -v setsid >/dev/null 2>&1; then setsid nohup bash "$0" "$@" >/dev/null 2>&1 & else nohup bash "$0" "$@" >/dev/null 2>&1 & fi';
  const child = spawn("bash", ["-c", launcher, UPDATE_SCRIPT, STATUS_FILE, LOG_FILE, check.branch], {
    cwd: APP_DIR,
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  child.on("error", async (err) => {
    await fs.writeFile(
      STATUS_FILE,
      JSON.stringify({ ...initial, state: "failed", message: `Gagal menjalankan bash: ${err.message}`, finishedAt: new Date().toISOString() })
    );
  });
  child.unref();
  return initial;
}
