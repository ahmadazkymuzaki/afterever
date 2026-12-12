"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatDateTimeID } from "@/lib/utils";
import type { UpdateCheckResult, UpdateRunStatus, VersionInfo } from "@/lib/system-update";

const POLL_MS = 2500;

export function SystemUpdatePanel({
  initialVersion,
  initialRun,
  mfaReady,
}: {
  initialVersion: VersionInfo;
  initialRun: UpdateRunStatus;
  mfaReady: boolean;
}) {
  const [version, setVersion] = useState(initialVersion);
  const [run, setRun] = useState(initialRun);
  const [check, setCheck] = useState<UpdateCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [starting, setStarting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [serverDown, setServerDown] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);
  const prevState = useRef(initialRun.state);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/system/update", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as { version: VersionInfo; run: UpdateRunStatus };
      setServerDown(false);
      setVersion(json.version);
      setRun(json.run);
    } catch {
      // During `pm2 reload` the server is briefly unreachable; keep polling.
      setServerDown(true);
    }
  }, []);

  // Poll while an update is running, and once more after a success to catch the reload.
  useEffect(() => {
    if (run.state !== "running" && !serverDown) return;
    const id = window.setInterval(refreshStatus, POLL_MS);
    return () => window.clearInterval(id);
  }, [run.state, serverDown, refreshStatus]);

  useEffect(() => {
    if (prevState.current === "running" && run.state === "success") {
      toast.success("Update selesai. Aplikasi dimuat ulang dengan versi terbaru.");
      setCheck(null);
    } else if (prevState.current === "running" && run.state === "failed") {
      toast.error(run.message || "Update gagal. Lihat log.");
    }
    prevState.current = run.state;
  }, [run.state, run.message]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [run.logTail]);

  async function handleCheck() {
    setChecking(true);
    try {
      const res = await fetch("/api/admin/system/update/check", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memeriksa update.");
      setCheck(json.check as UpdateCheckResult);
      const c = json.check as UpdateCheckResult;
      if (c.behind > 0) toast.success(`${c.behind} pembaruan tersedia.`);
      else toast.success("Aplikasi sudah versi terbaru.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memeriksa update.");
    } finally {
      setChecking(false);
    }
  }

  async function handleRun() {
    setStarting(true);
    try {
      const res = await fetch("/api/admin/system/update/run", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memulai update.");
      setRun(json.run as UpdateRunStatus);
      setConfirmOpen(false);
      toast.message("Update dimulai. Jangan tutup halaman ini.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memulai update.");
    } finally {
      setStarting(false);
    }
  }

  const running = run.state === "running";
  const canRun = !!check?.canUpdate && mfaReady && !running;

  return (
    <div className="space-y-6">
      {/* Current version */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">Versi Terpasang</p>
            {version.available && version.current ? (
              <>
                <p className="flex items-center gap-2 text-lg font-semibold text-[#1F2421]">
                  <GitCommitHorizontal className="h-5 w-5 text-[#5C7C67]" />
                  <code className="font-mono">{version.current.shortHash}</code>
                  {version.appVersion && <Badge variant="secondary">v{version.appVersion}</Badge>}
                </p>
                <p className="truncate text-sm text-[#1F2421]">{version.current.subject}</p>
                <p className="text-xs text-[#647068]">
                  {version.current.author} · {formatDateTimeID(version.current.date)}
                </p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-[#647068]">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span className="font-mono">{version.branch}</span>
                  <span>·</span>
                  <span className="break-all font-mono">{version.remoteUrl}</span>
                </p>
              </>
            ) : (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{version.reason || "Informasi versi tidak tersedia."}</span>
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" onClick={handleCheck} isLoading={checking} disabled={!version.available || running}>
              {!checking && <RefreshCw className="h-4 w-4" />}
              Cek Update
            </Button>
            <Button onClick={() => setConfirmOpen(true)} disabled={!canRun}>
              <Download className="h-4 w-4" />
              Update Sekarang
            </Button>
          </div>
        </div>

        {version.available && (version.dirtyFiles?.length ?? 0) > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-medium">File yang diubah langsung di server ({version.dirtyFiles!.length}):</p>
            <p className="mt-1 break-all font-mono">{version.dirtyFiles!.slice(0, 8).join(", ")}</p>
          </div>
        )}

        {!mfaReady && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-3 text-xs text-[#647068]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8E6D3B]" />
            <span>
              Menjalankan update butuh MFA TOTP yang aktif dan terverifikasi. Aktifkan di{" "}
              <a href="/admin/settings" className="font-medium text-[#5C7C67] underline-offset-2 hover:underline">
                Konfigurasi &amp; MFA
              </a>
              . Cek update tetap bisa dilakukan.
            </span>
          </div>
        )}
      </Card>

      {/* Check result */}
      {check && (
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {check.behind > 0 ? (
                <Badge variant="gold">{check.behind} pembaruan tersedia</Badge>
              ) : (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Sudah versi terbaru
                </Badge>
              )}
              {check.ahead > 0 && <Badge variant="warning">{check.ahead} commit lokal</Badge>}
            </div>
            <p className="text-xs text-[#647068]">Dicek {formatDateTimeID(check.checkedAt)}</p>
          </div>

          {check.blockedReason && check.behind > 0 && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{check.blockedReason}</span>
            </div>
          )}

          {check.incoming.length > 0 ? (
            <ul className="divide-y divide-[#EFEAE2] rounded-xl border border-[#EFEAE2]">
              {check.incoming.map((c) => (
                <li key={c.hash} className="flex items-start gap-3 px-4 py-3">
                  <code className="mt-0.5 shrink-0 rounded bg-[#F3EFEA] px-1.5 py-0.5 font-mono text-xs text-[#476251]">
                    {c.shortHash}
                  </code>
                  <div className="min-w-0">
                    <p className="text-sm text-[#1F2421]">{c.subject}</p>
                    <p className="text-xs text-[#647068]">
                      {c.author} · {formatDateTimeID(c.date)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            check.latestRemote && (
              <p className="text-sm text-[#647068]">
                Commit terbaru di GitHub: <code className="font-mono">{check.latestRemote.shortHash}</code> —{" "}
                {check.latestRemote.subject}
              </p>
            )
          )}
        </Card>
      )}

      {/* Run status + log */}
      {run.state !== "idle" && (
        <Card className="p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#1F2421]">
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#5C7C67]" />
              ) : run.state === "success" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-600" />
              )}
              <span>
                {running ? run.step || "Update berjalan…" : run.state === "success" ? "Update terakhir berhasil" : "Update terakhir gagal"}
              </span>
            </div>
            <p className="text-xs text-[#647068]">
              {run.startedAt && `Mulai ${formatDateTimeID(run.startedAt)}`}
              {run.finishedAt && ` · Selesai ${formatDateTimeID(run.finishedAt)}`}
            </p>
          </div>
          {run.message && !running && <p className="mb-3 text-sm text-[#647068]">{run.message}</p>}
          {serverDown && (
            <p className="mb-3 text-xs text-[#8E6D3B]">Server sedang dimuat ulang, menunggu tersambung kembali…</p>
          )}
          {run.logTail && (
            <pre
              ref={logRef}
              className="max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-[#1F2421] p-4 font-mono text-[11px] leading-relaxed text-[#E8E4DC]"
            >
              {run.logTail}
            </pre>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Jalankan update sekarang?"
        description={`Server akan menarik ${check?.behind ?? 0} commit dari GitHub, memasang dependensi, menjalankan migrasi database, membangun ulang aplikasi, lalu memuat ulang PM2. Aplikasi bisa tidak dapat diakses sekitar 1 menit saat dimuat ulang. Disarankan backup database terlebih dahulu.`}
        confirmLabel="Ya, Update"
        isLoading={starting}
        onConfirm={handleRun}
      />
    </div>
  );
}
