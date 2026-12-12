"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Power,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { GatewayStatusSummary } from "@/lib/whatsapp/gateway-client";

function gatewayBadge(status: string): { label: string; className: string } {
  switch (status) {
    case "CONNECTED":
      return {
        label: "Connected",
        className: "bg-[#EBF1EC] text-[#476251] border-[#C8D9CC]",
      };
    case "QR_READY":
      return {
        label: "QR Ready",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "CONNECTING":
      return {
        label: "Connecting",
        className: "bg-sky-50 text-sky-800 border-sky-200",
      };
    case "LOGGED_OUT":
      return {
        label: "Logged Out (Scan Ulang)",
        className: "bg-rose-50 text-rose-700 border-rose-200",
      };
    case "ERROR":
      return {
        label: "Error",
        className: "bg-rose-50 text-rose-700 border-rose-200",
      };
    default:
      return {
        label: "Disconnected",
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

export function WhatsAppGatewayPanel({
  initialGateway,
  canManageSecrets,
  onGoToSecurity,
  onStatusChange,
}: {
  initialGateway: GatewayStatusSummary;
  canManageSecrets: boolean;
  onGoToSecurity: () => void;
  onStatusChange?: (connected: boolean) => void;
}) {
  const [gateway, setGateway] = useState<GatewayStatusSummary>(initialGateway);
  const [mfaAuthorized, setMfaAuthorized] = useState<boolean>(canManageSecrets);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [queueFilter, setQueueFilter] = useState<"ALL" | "FAILED">("ALL");

  const fetchGatewayStatus = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch("/api/admin/whatsapp/gateway", {
          cache: "no-store",
        });
        const data = await res.json();
        if (res.ok && data.gateway) {
          setGateway(data.gateway);
          setMfaAuthorized(Boolean(data.mfaAuthorized));
          onStatusChange?.(data.gateway.status === "CONNECTED");
        }
      } catch {
        // ignore transient poll errors
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [onStatusChange]
  );

  useEffect(() => {
    setMfaAuthorized(canManageSecrets);
  }, [canManageSecrets]);

  useEffect(() => {
    const fastPoll =
      gateway.status === "CONNECTING" || gateway.status === "QR_READY";
    const intervalMs = fastPoll ? 2000 : 10000;
    const timer = setInterval(() => {
      void fetchGatewayStatus(true);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [gateway.status, fetchGatewayStatus]);

  async function sendCommand(action: "CONNECT" | "RECONNECT" | "DISCONNECT") {
    setBusyAction(action);
    try {
      const res = await fetch("/api/admin/whatsapp/gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Perintah WhatsApp Gateway gagal.");
      }
      setGateway(data.gateway);
      onStatusChange?.(data.gateway.status === "CONNECTED");

      if (action === "CONNECT") {
        toast.success("Permintaan koneksi dikirim ke worker. Menunggu QR / sesi...");
      } else if (action === "RECONNECT") {
        toast.success("Perintah reconnect dikirim ke worker Baileys.");
      } else {
        toast.success("WhatsApp Gateway diputus & sesi terenkripsi dihapus.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memproses perintah.");
    } finally {
      setBusyAction(null);
    }
  }

  const badge = gatewayBadge(gateway.status);

  return (
    <Card className="p-5 space-y-5 border-[#C8D9CC] bg-[#FAF8F5]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAE2] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <QrCode className="h-5 w-5 text-[#5C7C67]" />
            <h3 className="text-base font-semibold text-[#1F2421]">
              WhatsApp Gateway (Baileys QR Scanner)
            </h3>
            <Badge className={badge.className}>{badge.label}</Badge>
            <Badge
              className={
                gateway.workerOnline
                  ? "bg-[#EBF1EC] text-[#476251] border-[#C8D9CC]"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }
            >
              {gateway.workerOnline ? (
                <span className="inline-flex items-center gap-1">
                  <Wifi className="h-3 w-3" /> Worker Online
                  {gateway.workerPid ? ` (PID ${gateway.workerPid})` : ""}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <WifiOff className="h-3 w-3" /> Worker Offline
                </span>
              )}
            </Badge>
          </div>
          <p className="text-xs text-[#647068]">
            Koneksi WhatsApp Web socket berjalan pada background worker PM2 terpisah dengan kredensial &amp; encryption keys terenkripsi AES-256-GCM.
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#647068]">
            <span>
              Heartbeat:{" "}
              <strong className="text-[#1F2421]">
                {gateway.workerHeartbeatAt
                  ? new Date(gateway.workerHeartbeatAt).toLocaleString("id-ID")
                  : "Belum ada"}
              </strong>
            </span>
            <span>
              Reconnect Attempts:{" "}
              <strong className="text-[#1F2421]">{gateway.reconnectAttempts} / 10</strong>
            </span>
            <span>
              Singleton Lease:{" "}
              <strong className="text-[#1F2421]">
                {gateway.leaseActive ? "Aktif" : "Tidak Aktif"}
              </strong>
            </span>
          </div>
          {gateway.lastDisconnectReason && gateway.status !== "CONNECTED" && (
            <div className="mt-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
              Alasan terputus terakhir: {gateway.lastDisconnectReason}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => sendCommand("CONNECT")}
            disabled={!mfaAuthorized || busyAction !== null || gateway.status === "CONNECTED"}
            isLoading={busyAction === "CONNECT"}
          >
            <Power className="h-3.5 w-3.5" />
            Hubungkan WhatsApp
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => sendCommand("RECONNECT")}
            disabled={!mfaAuthorized || busyAction !== null}
            isLoading={busyAction === "RECONNECT"}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reconnect
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => sendCommand("DISCONNECT")}
            disabled={!mfaAuthorized || busyAction !== null || gateway.status === "DISCONNECTED"}
            isLoading={busyAction === "DISCONNECT"}
          >
            Disconnect
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => fetchGatewayStatus(false)}
            isLoading={refreshing}
          >
            Segarkan
          </Button>
        </div>
      </div>

      {!mfaAuthorized && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Akses QR Code serta kontrol Hubungkan/Reconnect/Disconnect dikunci hanya untuk Super Admin dengan <strong>MFA TOTP aktif</strong>.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onGoToSecurity}
          >
            Aktifkan MFA
          </Button>
        </div>
      )}

      {!gateway.workerOnline && (
        <div className="rounded-xl border border-amber-200 bg-white p-3 text-xs text-amber-900">
          <p className="font-semibold">Worker Gateway Belum Terdeteksi Online</p>
          <p className="mt-1 text-[#647068]">
            Jalankan service worker terpisah melalui PM2 (<code className="font-mono">pm2 start ecosystem.config.cjs --only everafter-wa-gateway</code>) atau <code className="font-mono">npm run wa:worker</code> agar QR Code dapat dibuat dan antrean pesan diproses.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: QR Scanner or Connected Device Card */}
        <div className="rounded-2xl border border-[#EFEAE2] bg-white p-5 flex flex-col items-center justify-center text-center min-h-[280px]">
          {gateway.status === "CONNECTED" ? (
            <div className="space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EBF1EC] text-[#476251]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1F2421]">
                  WhatsApp Gateway Terhubung
                </p>
                <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] px-4 py-2 text-xs">
                  <Smartphone className="h-4 w-4 text-[#5C7C67]" />
                  <span className="font-mono font-semibold text-[#1F2421]">
                    +{gateway.connectedPhone || "-"}
                  </span>
                  {gateway.connectedName && (
                    <span className="text-[#647068]">({gateway.connectedName})</span>
                  )}
                </div>
              </div>
              {gateway.lastConnectedAt && (
                <p className="text-[11px] text-[#8B948D]">
                  Terhubung sejak {new Date(gateway.lastConnectedAt).toLocaleString("id-ID")}
                </p>
              )}
            </div>
          ) : gateway.status === "QR_READY" && mfaAuthorized && gateway.qrDataUrl ? (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#1F2421]">
                Pindai QR Code dengan Aplikasi WhatsApp (Perangkat Tertaut)
              </p>
              <img
                src={gateway.qrDataUrl}
                alt="WhatsApp Gateway QR Code"
                className="mx-auto h-56 w-56 rounded-2xl border border-[#EFEAE2] bg-white p-2 shadow-xs"
              />
              <div className="flex items-center justify-center gap-2 text-xs text-[#647068]">
                <Badge className="bg-amber-50 text-amber-800 border-amber-200">
                  Berlaku {gateway.qrRemainingSeconds} detik
                </Badge>
                <span>Diperbarui otomatis jika kedaluwarsa</span>
              </div>
            </div>
          ) : gateway.status === "CONNECTING" ? (
            <div className="space-y-3 text-xs text-[#647068]">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#5C7C67]" />
              <p className="font-medium text-[#1F2421]">
                Menghubungkan ke sesi Baileys &amp; menyiapkan QR Code...
              </p>
              <p>Halaman ini memantau pembaruan secara otomatis setiap 2 detik.</p>
            </div>
          ) : (
            <div className="space-y-2 text-xs text-[#647068]">
              <QrCode className="mx-auto h-10 w-10 text-[#B5C4BA]" />
              <p className="font-medium text-[#1F2421]">
                {gateway.status === "LOGGED_OUT"
                  ? "Perangkat Keluar (Logged Out)"
                  : "Belum Terhubung ke WhatsApp"}
              </p>
              <p className="max-w-xs">
                {gateway.lastDisconnectReason ||
                  "Klik tombol Hubungkan WhatsApp untuk memulai pairing QR Code."}
              </p>
            </div>
          )}
        </div>

        {/* Right: Outbound Queue Stats & Sanitized Recent Queue */}
        <div className="rounded-2xl border border-[#EFEAE2] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#1F2421]">
                Antrean Pesan &amp; OTP Gateway
              </h4>
              <span className="text-[11px] text-[#8B948D]">
                OTP memakai kebijakan at-most-once &amp; dihapus setelah terkirim
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#FAF8F5] p-0.5 border border-[#EFEAE2] text-[11px]">
              <button
                type="button"
                onClick={() => setQueueFilter("ALL")}
                className={`rounded-md px-2 py-1 cursor-pointer ${
                  queueFilter === "ALL"
                    ? "bg-white font-semibold text-[#1F2421]"
                    : "text-[#647068]"
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter("FAILED")}
                className={`rounded-md px-2 py-1 cursor-pointer ${
                  queueFilter === "FAILED"
                    ? "bg-rose-50 font-semibold text-rose-700"
                    : "text-[#647068]"
                }`}
              >
                Gagal ({gateway.queueStats.failed24h})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-2.5">
              <div className="text-[10px] text-[#647068]">Pending</div>
              <div className="text-base font-semibold text-[#1F2421]">
                {gateway.queueStats.pending}
              </div>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-2.5">
              <div className="text-[10px] text-[#647068]">Diproses</div>
              <div className="text-base font-semibold text-sky-700">
                {gateway.queueStats.processing}
              </div>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-2.5">
              <div className="text-[10px] text-[#647068]">Terkirim (24j)</div>
              <div className="text-base font-semibold text-[#476251]">
                {gateway.queueStats.sent24h}
              </div>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-2.5">
              <div className="text-[10px] text-[#647068]">Gagal (24j)</div>
              <div className="text-base font-semibold text-rose-700">
                {gateway.queueStats.failed24h}
              </div>
            </div>
          </div>

          {(() => {
            const visibleQueue =
              queueFilter === "FAILED"
                ? gateway.recentQueue.filter(
                    (q) => q.status === "FAILED" || q.status === "CANCELLED"
                  )
                : gateway.recentQueue;

            if (visibleQueue.length === 0) {
              return (
                <div className="rounded-xl border border-dashed border-[#DED8CE] bg-[#FAF8F5] py-6 text-center text-xs text-[#647068]">
                  {queueFilter === "FAILED"
                    ? "Tidak ada antrean gagal pada daftar terbaru."
                    : "Belum ada antrean pengiriman pesan Baileys."}
                </div>
              );
            }

            return (
              <div className="max-h-56 overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-[#EFEAE2] text-[10px] uppercase text-[#8B948D]">
                      <th className="py-1.5 pr-2">Event</th>
                      <th className="py-1.5 pr-2">Tujuan</th>
                      <th className="py-1.5 pr-2">Status</th>
                      <th className="py-1.5 pr-2">Percobaan</th>
                      <th className="py-1.5">Detail Error / Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F1EB]">
                    {visibleQueue.map((q) => (
                      <tr key={q.id} className="align-top">
                        <td className="py-1.5 pr-2 font-medium text-[#1F2421]">
                          {q.eventType}
                        </td>
                        <td className="py-1.5 pr-2 font-mono">{q.recipientPhone}</td>
                        <td className="py-1.5 pr-2">
                          <Badge
                            className={
                              q.status === "SENT"
                                ? "bg-[#EBF1EC] text-[#476251] text-[10px]"
                                : q.status === "FAILED" || q.status === "CANCELLED"
                                  ? "bg-rose-50 text-rose-700 text-[10px]"
                                  : "bg-amber-50 text-amber-800 text-[10px]"
                            }
                          >
                            {q.status}
                          </Badge>
                        </td>
                        <td className="py-1.5 pr-2 whitespace-nowrap text-[#647068]">
                          {q.attempts}/{q.maxAttempts}
                        </td>
                        <td className="py-1.5 text-[#647068]">
                          {q.errorMessage ? (
                            <span className="text-rose-700">{q.errorMessage}</span>
                          ) : (
                            <span className="whitespace-nowrap">
                              {new Date(q.createdAt).toLocaleTimeString("id-ID")}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>
      </div>
    </Card>
  );
}
