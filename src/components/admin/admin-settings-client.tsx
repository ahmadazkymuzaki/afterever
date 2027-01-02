"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  Plug,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NOTIFICATION_EVENTS,
  SETTING_CATEGORIES,
  type SettingCategory,
} from "@/lib/settings/registry";
import type { TripayChannel } from "@/lib/payments/types";
import type { GatewayStatusSummary } from "@/lib/whatsapp/gateway-client";
import {
  AdminAccountPanel,
  type AdminAccountInfo,
} from "./settings/admin-account-panel";
import { DeliveryLogsTable } from "./settings/delivery-logs-table";
import { SettingField } from "./settings/setting-field";
import { WhatsAppGatewayPanel } from "./settings/whatsapp-gateway-panel";
import type {
  ClientBootstrapEnvItem,
  ClientDeliveryLog,
  ClientEncryptionStatus,
  ClientMfaStatus,
  ClientProviderStatus,
  ClientSettingItem,
  ClientStorageStats,
} from "./settings/types";

const CATEGORY_ICONS: Record<SettingCategory, typeof Globe> = {
  GENERAL: Globe,
  PAYMENT: CreditCard,
  WHATSAPP: MessageSquare,
  EMAIL: Mail,
  NOTIFICATIONS: Bell,
  SECURITY: ShieldCheck,
  STORAGE: HardDrive,
  INTEGRATIONS: Plug,
};

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function AdminSettingsClient({
  initialAdminAccount,
  initialSettings,
  initialBootstrapEnv,
  initialEncryptionStatus,
  initialMfaStatus,
  initialProviderStatus,
  initialStorageStats,
  initialDeliveryLogs,
  initialGatewaySummary,
}: {
  initialAdminAccount?: AdminAccountInfo;
  initialSettings: ClientSettingItem[];
  initialBootstrapEnv: ClientBootstrapEnvItem[];
  initialEncryptionStatus: ClientEncryptionStatus;
  initialMfaStatus: ClientMfaStatus;
  initialProviderStatus: ClientProviderStatus;
  initialStorageStats: ClientStorageStats;
  initialDeliveryLogs: ClientDeliveryLog[];
  initialGatewaySummary: GatewayStatusSummary;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab")?.toUpperCase() as SettingCategory | undefined;
  const initialTab: SettingCategory = SETTING_CATEGORIES.some((c) => c.id === tabParam)
    ? tabParam!
    : "GENERAL";

  const [activeTab, setActiveTab] = useState<SettingCategory>(initialTab);
  const [settings, setSettings] = useState<ClientSettingItem[]>(initialSettings);
  const [bootstrapEnv, setBootstrapEnv] =
    useState<ClientBootstrapEnvItem[]>(initialBootstrapEnv);
  const [encryptionStatus, setEncryptionStatus] =
    useState<ClientEncryptionStatus>(initialEncryptionStatus);
  const [mfaStatus, setMfaStatus] = useState<ClientMfaStatus>(initialMfaStatus);
  const [providerStatus, setProviderStatus] =
    useState<ClientProviderStatus>(initialProviderStatus);
  const [storageStats, setStorageStats] =
    useState<ClientStorageStats>(initialStorageStats);
  const [logs, setLogs] = useState<ClientDeliveryLog[]>(initialDeliveryLogs);

  const [draftValues, setDraftValues] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const s of initialSettings) {
      map[s.key] = s.isSecret ? "" : s.value;
    }
    return map;
  });
  const [clearSecrets, setClearSecrets] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  // Provider connection & test send states
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [tripayTestResult, setTripayTestResult] = useState<{
    ok: boolean;
    message: string;
    channels: TripayChannel[];
  } | null>(null);
  const [waTestResult, setWaTestResult] = useState<{
    ok: boolean;
    message: string;
    displayPhoneNumber?: string | null;
    verifiedName?: string | null;
  } | null>(null);
  const [emailTestResult, setEmailTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [testWaPhone, setTestWaPhone] = useState("");
  const [testWaMsg, setTestWaMsg] = useState("");
  const [sendingTestWa, setSendingTestWa] = useState(false);

  const [testEmailTo, setTestEmailTo] = useState("");
  const [testEmailMsg, setTestEmailMsg] = useState("");
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // MFA TOTP states
  const [pendingSecret, setPendingSecret] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [busyMfa, setBusyMfa] = useState(false);

  const activeCategoryMeta = useMemo(
    () => SETTING_CATEGORIES.find((c) => c.id === activeTab) ?? SETTING_CATEGORIES[0],
    [activeTab]
  );

  const categorySettings = useMemo(
    () => settings.filter((s) => s.category === activeTab),
    [settings, activeTab]
  );

  function selectTab(nextTab: SettingCategory) {
    setActiveTab(nextTab);
    router.replace(`/admin/settings?tab=${nextTab}`, { scroll: false });
  }

  function resetDraftsFromServer(freshSettings: ClientSettingItem[]) {
    setSettings(freshSettings);
    setDraftValues((prev) => {
      const next = { ...prev };
      for (const s of freshSettings) {
        next[s.key] = s.isSecret ? "" : s.value;
      }
      return next;
    });
    setClearSecrets({});
  }

  async function refreshLogs(channel?: "EMAIL" | "WHATSAPP" | "TRIPAY") {
    setLoadingLogs(true);
    try {
      const qs = channel ? `?channel=${channel}&limit=25` : "?limit=40";
      const res = await fetch(`/api/admin/settings/logs${qs}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.logs)) {
        setLogs(data.logs);
      }
    } finally {
      setLoadingLogs(false);
    }
  }

  async function saveActiveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payloadItems = categorySettings
        .filter((item) => !item.readOnly)
        .flatMap((item) => {
          if (item.isSecret) {
            const shouldClear = Boolean(clearSecrets[item.key]);
            const rawSecret = (draftValues[item.key] ?? "").trim();
            if (!shouldClear && !rawSecret) {
              return [];
            }
            return [{ key: item.key, value: rawSecret, clearSecret: shouldClear }];
          }
          return [{ key: item.key, value: draftValues[item.key] ?? "" }];
        });

      if (payloadItems.length === 0) {
        toast.info("Tidak ada perubahan konfigurasi yang perlu disimpan.");
        return;
      }

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: payloadItems }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan konfigurasi.");
      }

      resetDraftsFromServer(data.settings);
      setBootstrapEnv(data.bootstrapEnvStatus);
      setEncryptionStatus(data.encryptionStatus);
      setMfaStatus(data.mfaStatus);
      setProviderStatus(data.providerStatus);
      setStorageStats(data.storageStats);

      toast.success(
        `Konfigurasi kategori "${activeCategoryMeta.label}" berhasil disimpan.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection(provider: "TRIPAY" | "WHATSAPP" | "EMAIL") {
    setTestingProvider(provider);
    try {
      const res = await fetch("/api/admin/settings/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!res.ok && !data.message) {
        throw new Error(data.error || "Gagal menguji koneksi.");
      }

      if (provider === "TRIPAY") {
        setTripayTestResult({
          ok: Boolean(data.ok),
          message: data.message,
          channels: Array.isArray(data.channels) ? data.channels : [],
        });
      } else if (provider === "WHATSAPP") {
        setWaTestResult({
          ok: Boolean(data.ok),
          message: data.message,
          displayPhoneNumber: data.displayPhoneNumber,
          verifiedName: data.verifiedName,
        });
      } else {
        setEmailTestResult({
          ok: Boolean(data.ok),
          message: data.message,
        });
      }

      if (data.ok) toast.success(data.message);
      else toast.error(data.message || "Uji koneksi gagal.");

      await refreshLogs();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menguji koneksi.");
    } finally {
      setTestingProvider(null);
    }
  }

  async function handleTestSend(channel: "WHATSAPP" | "EMAIL", e: React.FormEvent) {
    e.preventDefault();
    if (channel === "WHATSAPP") setSendingTestWa(true);
    else setSendingTestEmail(true);

    try {
      const recipient = channel === "WHATSAPP" ? testWaPhone : testEmailTo;
      const message = channel === "WHATSAPP" ? testWaMsg : testEmailMsg;

      const res = await fetch("/api/admin/settings/test-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          recipient,
          message: message.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "Pengiriman pesan tes gagal.");
      }
      toast.success(data.message || "Pesan tes berhasil dikirim.");
      await refreshLogs(channel);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim pesan tes.");
      await refreshLogs(channel);
    } finally {
      if (channel === "WHATSAPP") setSendingTestWa(false);
      else setSendingTestEmail(false);
    }
  }

  async function initiateMfa() {
    setBusyMfa(true);
    try {
      const res = await fetch("/api/admin/auth/mfa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "INITIATE" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memulai setup MFA.");
      setPendingSecret(data.secret);
      setQrDataUrl(data.qrDataUrl);
      setTotpCode("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memulai MFA.");
    } finally {
      setBusyMfa(false);
    }
  }

  async function enableMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingSecret) return;
    setBusyMfa(true);
    try {
      const res = await fetch("/api/admin/auth/mfa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ENABLE",
          secret: pendingSecret,
          code: totpCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengaktifkan MFA.");
      setMfaStatus({
        mfaEnabled: true,
        mfaVerified: true,
        canManageSecrets: true,
      });
      setPendingSecret(null);
      setQrDataUrl(null);
      setTotpCode("");
      toast.success(
        "MFA TOTP aktif & sesi terverifikasi! Pengelolaan kredensial terenkripsi kini terbuka."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengaktifkan MFA.");
    } finally {
      setBusyMfa(false);
    }
  }

  async function disableMfa(e: React.FormEvent) {
    e.preventDefault();
    setBusyMfa(true);
    try {
      const res = await fetch("/api/admin/auth/mfa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DISABLE", code: totpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menonaktifkan MFA.");
      setMfaStatus({
        mfaEnabled: false,
        mfaVerified: false,
        canManageSecrets: false,
      });
      setTotpCode("");
      toast.success("MFA TOTP dinonaktifkan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menonaktifkan MFA.");
    } finally {
      setBusyMfa(false);
    }
  }

  const emailLogs = useMemo(
    () => logs.filter((l) => l.channel === "EMAIL"),
    [logs]
  );
  const whatsappLogs = useMemo(
    () => logs.filter((l) => l.channel === "WHATSAPP"),
    [logs]
  );

  return (
    <div className="space-y-6">
      {/* Top 8-Category Navigation */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {SETTING_CATEGORIES.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.id];
          const active = activeTab === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => selectTab(cat.id)}
              className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition cursor-pointer ${
                active
                  ? "border-[#5C7C67] bg-[#18211C] text-white shadow-sm"
                  : "border-[#EFEAE2] bg-white text-[#1F2421] hover:border-[#C8D9CC] hover:bg-[#FAF8F5]"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-[#9AD0AC]" : "text-[#5C7C67]"}`} />
              <span className="text-xs font-semibold leading-tight">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Encryption & MFA Guard Alert for Secret Tabs */}
      {activeCategoryMeta.hasSecrets && !mfaStatus.canManageSecrets && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Pengelolaan Kredensial Rahasia Memerlukan MFA TOTP Terverifikasi
              </p>
              <p className="mt-0.5 text-amber-800">
                Pengaturan non-rahasia tetap dapat diubah, namun pengubahan/penghapusan API Key, Token, atau Password terkunci hingga MFA diaktifkan pada tab Keamanan.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => selectTab("SECURITY")}
          >
            Aktifkan MFA di Tab Keamanan
          </Button>
        </div>
      )}

      {/* Main Category Panel */}
      <Card className="p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAE2] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1F2421]">
              {activeCategoryMeta.label}
            </h2>
            <p className="mt-1 text-xs text-[#647068]">
              {activeCategoryMeta.description}
            </p>
          </div>

          {/* Live Status Summary Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "PAYMENT" && (
              <Badge
                className={
                  providerStatus.tripay.enabled && providerStatus.tripay.configured
                    ? "bg-[#EBF1EC] text-[#476251]"
                    : "bg-amber-50 text-amber-800"
                }
              >
                TriPay ({providerStatus.tripay.mode.toUpperCase()}):{" "}
                {!providerStatus.tripay.enabled
                  ? "Nonaktif"
                  : providerStatus.tripay.configured
                    ? "Terkonfigurasi"
                    : "Belum Lengkap"}
              </Badge>
            )}
            {activeTab === "WHATSAPP" && (
              <Badge
                className={
                  providerStatus.whatsapp.enabled && providerStatus.whatsapp.configured
                    ? "bg-[#EBF1EC] text-[#476251]"
                    : "bg-amber-50 text-amber-800"
                }
              >
                WhatsApp ({providerStatus.whatsapp.provider}):{" "}
                {!providerStatus.whatsapp.enabled
                  ? "Nonaktif"
                  : providerStatus.whatsapp.configured
                    ? "Terhubung / Siap"
                    : "Belum Terhubung / Belum Lengkap"}
              </Badge>
            )}
            {activeTab === "EMAIL" && (
              <Badge
                className={
                  providerStatus.email.enabled && providerStatus.email.configured
                    ? "bg-[#EBF1EC] text-[#476251]"
                    : "bg-amber-50 text-amber-800"
                }
              >
                Email ({providerStatus.email.provider}):{" "}
                {!providerStatus.email.enabled
                  ? "Nonaktif"
                  : providerStatus.email.configured
                    ? "Siap"
                    : "Konfigurasi Belum Lengkap"}
              </Badge>
            )}
          </div>
        </div>

        {/* Category-specific Interactive Panels */}
        {activeTab === "GENERAL" && draftValues.platform_logo_url && (
          <div className="flex items-center gap-4 rounded-2xl border border-[#EFEAE2] bg-[#FAF8F5] p-4">
            <img
              src={draftValues.platform_logo_url}
              alt={draftValues.platform_name || "Logo Platform"}
              className="h-12 max-w-[160px] rounded-lg bg-white p-1.5 object-contain border border-[#EFEAE2]"
            />
            <div className="text-xs text-[#647068]">
              <p className="font-semibold text-[#1F2421]">Pratinjau Logo Platform</p>
              <p>Digunakan pada header email sistem dan branding terpusat.</p>
            </div>
          </div>
        )}

        {activeTab === "PAYMENT" && (
          <div className="space-y-4 rounded-2xl border border-[#EFEAE2] bg-[#FAF8F5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2421]">
                  Uji Koneksi &amp; Channel Pembayaran Dinamis TriPay
                </h3>
                <p className="text-xs text-[#647068]">
                  Satu-satunya gateway pembayaran SaaS (Midtrans &amp; Xendit dinonaktifkan). Simpan perubahan terlebih dahulu sebelum menguji koneksi baru.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleTestConnection("TRIPAY")}
                isLoading={testingProvider === "TRIPAY"}
              >
                <RefreshCw className="h-4 w-4" />
                Uji Koneksi &amp; Muat Channel TriPay
              </Button>
            </div>

            {tripayTestResult && (
              <div className="space-y-3">
                <div
                  className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                    tripayTestResult.ok
                      ? "border-[#C8D9CC] bg-[#EBF1EC] text-[#334E3C]"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {tripayTestResult.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{tripayTestResult.message}</span>
                </div>

                {tripayTestResult.channels.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-[#EFEAE2] bg-white p-3">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EFEAE2] text-[11px] uppercase text-[#8B948D]">
                          <th className="py-1.5 pr-3">Kode</th>
                          <th className="py-1.5 pr-3">Nama Channel</th>
                          <th className="py-1.5 pr-3">Grup</th>
                          <th className="py-1.5 pr-3">Minimal</th>
                          <th className="py-1.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F5F1EB]">
                        {tripayTestResult.channels.map((ch) => (
                          <tr key={ch.code}>
                            <td className="py-1.5 pr-3 font-mono font-semibold">{ch.code}</td>
                            <td className="py-1.5 pr-3">{ch.name}</td>
                            <td className="py-1.5 pr-3 text-[#647068]">{ch.group}</td>
                            <td className="py-1.5 pr-3">
                              Rp {ch.minimumAmount.toLocaleString("id-ID")}
                            </td>
                            <td className="py-1.5">
                              <Badge className="bg-[#EBF1EC] text-[#476251]">Aktif</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Settings Form for active tab (except NOTIFICATIONS which uses Matrix UI) */}
        {activeTab === "NOTIFICATIONS" ? (
          <form onSubmit={saveActiveCategory} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-xs">
                <span className="font-semibold text-[#1F2421]">Status Channel Email: </span>
                <span
                  className={
                    providerStatus.email.enabled && providerStatus.email.configured
                      ? "text-[#476251] font-medium"
                      : "text-amber-700 font-medium"
                  }
                >
                  {providerStatus.email.enabled && providerStatus.email.configured
                    ? "Aktif & Terkonfigurasi"
                    : "Belum Aktif / Belum Lengkap (Email tidak akan dikirim)"}
                </span>
              </div>
              <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-xs">
                <span className="font-semibold text-[#1F2421]">Status Channel WhatsApp: </span>
                <span
                  className={
                    providerStatus.whatsapp.enabled && providerStatus.whatsapp.configured
                      ? "text-[#476251] font-medium"
                      : "text-amber-700 font-medium"
                  }
                >
                  {providerStatus.whatsapp.enabled && providerStatus.whatsapp.configured
                    ? "Aktif & Terkonfigurasi"
                    : "Belum Aktif / Belum Lengkap (WhatsApp tidak akan dikirim)"}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#EFEAE2]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5]">
                  <tr className="border-b border-[#EFEAE2] text-[11px] uppercase tracking-wider text-[#647068]">
                    <th className="p-3.5">Jenis Peristiwa</th>
                    <th className="p-3.5 text-center">Channel Email</th>
                    <th className="p-3.5 text-center">Channel WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE2] bg-white">
                  {NOTIFICATION_EVENTS.map((ev) => {
                    const emailKey = `notif_${ev.event}_email`;
                    const waKey = `notif_${ev.event}_whatsapp`;
                    const emailOn = draftValues[emailKey] === "true";
                    const waOn = draftValues[waKey] === "true";
                    return (
                      <tr key={ev.event}>
                        <td className="p-3.5">
                          <div className="font-semibold text-[#1F2421]">{ev.label}</div>
                          <div className="text-[11px] text-[#647068]">{ev.description}</div>
                        </td>
                        <td className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftValues((prev) => ({
                                ...prev,
                                [emailKey]: emailOn ? "false" : "true",
                              }))
                            }
                            className={`inline-flex h-6 w-11 cursor-pointer items-center rounded-full p-0.5 transition ${
                              emailOn ? "bg-[#5C7C67]" : "bg-stone-300"
                            }`}
                          >
                            <span
                              className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                                emailOn ? "translate-x-5" : "translate-x-0"
                              }`}
                            />
                          </button>
                        </td>
                        <td className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftValues((prev) => ({
                                ...prev,
                                [waKey]: waOn ? "false" : "true",
                              }))
                            }
                            className={`inline-flex h-6 w-11 cursor-pointer items-center rounded-full p-0.5 transition ${
                              waOn ? "bg-[#5C7C67]" : "bg-stone-300"
                            }`}
                          >
                            <span
                              className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                                waOn ? "translate-x-5" : "translate-x-0"
                              }`}
                            />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <Button type="submit" isLoading={saving}>
                <Save className="h-4 w-4" />
                Simpan Pengaturan Notifikasi
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={saveActiveCategory} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {categorySettings.map((item) => (
                <SettingField
                  key={item.key}
                  item={item}
                  value={draftValues[item.key] ?? ""}
                  clearSecret={Boolean(clearSecrets[item.key])}
                  canManageSecrets={mfaStatus.canManageSecrets}
                  onChange={(nextVal) =>
                    setDraftValues((prev) => ({ ...prev, [item.key]: nextVal }))
                  }
                  onToggleClearSecret={(nextClear) =>
                    setClearSecrets((prev) => ({ ...prev, [item.key]: nextClear }))
                  }
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE2] pt-4">
              <p className="text-[11px] text-[#647068]">
                Prioritas konfigurasi runtime: <strong>Database UI</strong> → <strong>.env Server Fallback</strong> → <strong>Default</strong>.
              </p>
              <Button type="submit" isLoading={saving}>
                <Save className="h-4 w-4" />
                Simpan {activeCategoryMeta.label}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* WHATSAPP & OTP: Baileys QR Gateway + Test Connection + Test Send + Sanitized Logs */}
      {activeTab === "WHATSAPP" && (
        <div className="space-y-6">
          <WhatsAppGatewayPanel
            initialGateway={initialGatewaySummary}
            canManageSecrets={mfaStatus.canManageSecrets}
            onGoToSecurity={() => selectTab("SECURITY")}
            onStatusChange={(connected) => {
              if ((draftValues.whatsapp_provider || "BAILEYS_QR") === "BAILEYS_QR") {
                setProviderStatus((prev) => ({
                  ...prev,
                  whatsapp: {
                    ...prev.whatsapp,
                    configured: connected,
                  },
                }));
              }
            }}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#1F2421]">
                    Uji Koneksi Provider WhatsApp
                  </h3>
                  <p className="text-xs text-[#647068]">
                    Verifikasi kesiapan koneksi Baileys QR Worker atau Meta Cloud Graph API.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleTestConnection("WHATSAPP")}
                  isLoading={testingProvider === "WHATSAPP"}
                >
                  <RefreshCw className="h-4 w-4" />
                  Uji Koneksi
                </Button>
              </div>
              {waTestResult && (
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    waTestResult.ok
                      ? "border-[#C8D9CC] bg-[#EBF1EC] text-[#334E3C]"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <p className="font-medium">{waTestResult.message}</p>
                  {waTestResult.displayPhoneNumber && (
                    <p className="mt-1">Nomor Resmi: {waTestResult.displayPhoneNumber}</p>
                  )}
                </div>
              )}
              <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-[11px] text-[#647068]">
                Endpoint Verifikasi Webhook Meta:{" "}
                <code className="font-mono text-[#1F2421]">GET /api/webhooks/whatsapp</code>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-base font-semibold text-[#1F2421]">
                Kirim Pesan Tes WhatsApp
              </h3>
              <form
                onSubmit={(e) => handleTestSend("WHATSAPP", e)}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label>Nomor WhatsApp Tujuan</Label>
                  <Input
                    required
                    placeholder="0812xxxxxxxx atau 62812xxxxxxxx"
                    value={testWaPhone}
                    onChange={(e) => setTestWaPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Pesan Tes (Opsional)</Label>
                  <Input
                    placeholder="Uji koneksi WhatsApp Business Cloud API EverAfter"
                    value={testWaMsg}
                    onChange={(e) => setTestWaMsg(e.target.value)}
                  />
                </div>
                <Button type="submit" isLoading={sendingTestWa}>
                  <Send className="h-4 w-4" />
                  Kirim Pesan Tes WhatsApp
                </Button>
              </form>
            </Card>
          </div>

          <DeliveryLogsTable
            title="Riwayat Pengiriman & Log Error WhatsApp"
            logs={whatsappLogs}
            loading={loadingLogs}
            onRefresh={() => refreshLogs("WHATSAPP")}
          />
        </div>
      )}

      {/* EMAIL & SMTP Test Connection + Test Email + Sanitized Logs */}
      {activeTab === "EMAIL" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#1F2421]">
                    Test SMTP / Email API Connection
                  </h3>
                  <p className="text-xs text-[#647068]">
                    Menguji jabat tangan koneksi SMTP (TLS/SSL/STARTTLS) atau kredensial API.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleTestConnection("EMAIL")}
                  isLoading={testingProvider === "EMAIL"}
                >
                  <RefreshCw className="h-4 w-4" />
                  Test Connection
                </Button>
              </div>
              {emailTestResult && (
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    emailTestResult.ok
                      ? "border-[#C8D9CC] bg-[#EBF1EC] text-[#334E3C]"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {emailTestResult.message}
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-base font-semibold text-[#1F2421]">
                Send Test Email
              </h3>
              <form
                onSubmit={(e) => handleTestSend("EMAIL", e)}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label>Email Penerima</Label>
                  <Input
                    required
                    type="email"
                    placeholder="admin@everafter.id"
                    value={testEmailTo}
                    onChange={(e) => setTestEmailTo(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Catatan Uji (Opsional)</Label>
                  <Input
                    placeholder="Verifikasi template branding email EverAfter"
                    value={testEmailMsg}
                    onChange={(e) => setTestEmailMsg(e.target.value)}
                  />
                </div>
                <Button type="submit" isLoading={sendingTestEmail}>
                  <Send className="h-4 w-4" />
                  Send Test Email
                </Button>
              </form>
            </Card>
          </div>

          <DeliveryLogsTable
            title="Riwayat Pengiriman & Log Error Email"
            logs={emailLogs}
            loading={loadingLogs}
            onRefresh={() => refreshLogs("EMAIL")}
          />
        </div>
      )}

      {/* SECURITY Extra Panels: Super Admin Account + MFA TOTP + Encryption Key + Bootstrap ENV */}
      {activeTab === "SECURITY" && (
        <div className="space-y-6">
          {initialAdminAccount && (
            <AdminAccountPanel initialAccount={initialAdminAccount} />
          )}
          <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#5C7C67]" />
                <h2 className="font-display text-xl font-semibold text-[#1F2421]">
                  Keamanan MFA Super Admin (TOTP)
                </h2>
              </div>
              <Badge
                className={
                  mfaStatus.mfaEnabled
                    ? "bg-[#EBF1EC] text-[#476251]"
                    : "bg-amber-50 text-amber-800"
                }
              >
                {mfaStatus.mfaEnabled ? "Aktif" : "Belum Aktif"}
              </Badge>
            </div>

            <p className="text-xs leading-relaxed text-[#647068]">
              MFA TOTP wajib diaktifkan dan terverifikasi pada sesi admin aktif untuk menambah, mengubah, atau menghapus kredensial rahasia platform.
            </p>

            {!mfaStatus.mfaEnabled && !pendingSecret && (
              <Button onClick={initiateMfa} isLoading={busyMfa}>
                <KeyRound className="h-4 w-4" />
                Siapkan TOTP Authenticator
              </Button>
            )}

            {pendingSecret && qrDataUrl && (
              <form
                onSubmit={enableMfa}
                className="space-y-4 rounded-2xl border border-[#EFEAE2] bg-[#FAF8F5] p-4"
              >
                <p className="text-xs font-medium text-[#1F2421]">
                  1. Scan QR Code ini dengan aplikasi Authenticator:
                </p>
                <img
                  src={qrDataUrl}
                  alt="MFA QR"
                  className="mx-auto h-44 w-44 rounded-xl bg-white p-2"
                />
                <p className="text-center font-mono text-xs text-[#647068]">
                  Manual Secret: {pendingSecret}
                </p>
                <div>
                  <Label>2. Masukkan Kode Verifikasi 6 Digit</Label>
                  <Input
                    required
                    maxLength={6}
                    placeholder="123456"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" isLoading={busyMfa}>
                    Aktifkan MFA
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setPendingSecret(null);
                      setQrDataUrl(null);
                    }}
                  >
                    Batal
                  </Button>
                </div>
              </form>
            )}

            {mfaStatus.mfaEnabled && (
              <form
                onSubmit={disableMfa}
                className="space-y-3 rounded-2xl border border-[#EFEAE2] bg-[#FAF8F5] p-4"
              >
                <p className="text-xs text-[#647068]">
                  Untuk menonaktifkan MFA, masukkan 6 digit kode TOTP aktif saat ini:
                </p>
                <Input
                  required
                  maxLength={6}
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                />
                <Button type="submit" variant="outline" isLoading={busyMfa}>
                  Nonaktifkan MFA
                </Button>
              </form>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#1F2421]">
                Enkripsi &amp; Variabel Bootstrap `.env`
              </h2>
              <Badge
                className={
                  encryptionStatus.valid && encryptionStatus.dedicatedKey
                    ? "bg-[#EBF1EC] text-[#476251]"
                    : "bg-rose-50 text-rose-700"
                }
              >
                {encryptionStatus.source}
              </Badge>
            </div>
            <p className="text-xs text-[#647068]">
              Konfigurasi infrastruktur berikut wajib tetap berada di environment server (`.env`) dan tidak pernah disimpan di database.
            </p>

            {(!encryptionStatus.valid || !encryptionStatus.dedicatedKey) && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                {encryptionStatus.error ||
                  "Tetapkan TRIPAY_CONFIG_ENCRYPTION_KEY (atau PLATFORM_ENCRYPTION_KEY) 64 karakter hex pada .env yang terpisah dari SESSION_SECRET."}
              </div>
            )}

            <div className="space-y-2">
              {bootstrapEnv.map((envItem) => (
                <div
                  key={envItem.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <code className="font-mono text-xs font-semibold text-[#1F2421]">
                        {envItem.key}
                      </code>
                      {envItem.required && (
                        <span className="text-[10px] font-medium text-[#647068]">
                          (Wajib)
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#647068]">
                      {envItem.description}
                    </p>
                  </div>
                  <Badge
                    className={
                      envItem.configured
                        ? "bg-[#EBF1EC] text-[#476251]"
                        : "bg-rose-50 text-rose-700"
                    }
                  >
                    {envItem.configured ? "Tersedia" : "Belum Diset"}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
          </div>
        </div>
      )}

      {/* STORAGE Extra Info Panel */}
      {activeTab === "STORAGE" && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1F2421]">
                Statistik Penyimpanan &amp; Path Infrastruktur
              </h3>
              <p className="text-xs text-[#647068]">
                Path disk lokal dikendalikan melalui variabel <code className="font-mono">STORAGE_ROOT</code> di <code className="font-mono">.env</code> demi konsistensi volume server.
              </p>
            </div>
            <div className="flex items-center gap-4 text-right">
              <div>
                <div className="text-[11px] text-[#8B948D]">Total File Tersimpan</div>
                <div className="text-lg font-semibold text-[#1F2421]">
                  {storageStats.totalFiles} file
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#8B948D]">Total Ukuran Disk</div>
                <div className="text-lg font-semibold text-[#1F2421]">
                  {formatBytes(storageStats.totalBytes)}
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* INTEGRATIONS Extra Reference Panel */}
      {activeTab === "INTEGRATIONS" && (
        <Card className="p-5 space-y-2">
          <h3 className="text-sm font-semibold text-[#1F2421]">
            Referensi Endpoint Integrasi EverAfter
          </h3>
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3">
              <div className="font-semibold text-[#1F2421]">Webhook Callback TriPay</div>
              <code className="mt-1 block font-mono text-[11px] text-[#476251]">
                POST /api/webhooks/payments/tripay
              </code>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3">
              <div className="font-semibold text-[#1F2421]">Verifikasi Webhook Meta WhatsApp</div>
              <code className="mt-1 block font-mono text-[11px] text-[#476251]">
                GET /api/webhooks/whatsapp
              </code>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3">
              <div className="font-semibold text-[#1F2421]">Konfigurasi Publik Frontend</div>
              <code className="mt-1 block font-mono text-[11px] text-[#476251]">
                GET /api/public/platform-config
              </code>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3">
              <div className="font-semibold text-[#1F2421]">Autentikasi OTP</div>
              <code className="mt-1 block font-mono text-[11px] text-[#476251]">
                POST /api/auth/otp/request &amp; /verify
              </code>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
