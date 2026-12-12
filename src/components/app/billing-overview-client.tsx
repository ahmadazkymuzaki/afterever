"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  Crown,
  History,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDateID, formatIDR } from "@/lib/utils";
import type { WorkspaceEntitlementSummary } from "@/lib/entitlements";

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Aktif", className: "bg-[#EBF1EC] text-[#476251]" },
  TRIAL: { label: "Uji Coba (Trial)", className: "bg-sky-50 text-sky-700" },
  PAST_DUE: { label: "Masa Tenggang (Past Due)", className: "bg-amber-50 text-amber-800" },
  EXPIRED: { label: "Kedaluwarsa", className: "bg-rose-50 text-rose-700" },
  CANCELLED: { label: "Dibatalkan", className: "bg-stone-100 text-stone-700" },
};

export function BillingOverviewClient({
  entitlements,
  userRole,
}: {
  entitlements: WorkspaceEntitlementSummary;
  userRole: "OWNER" | "PARTNER";
}) {
  const router = useRouter();
  const [busyAction, setBusyAction] = useState<"cancel" | "downgrade" | null>(null);

  const badge = STATUS_BADGE[entitlements.subscription.status] ?? {
    label: entitlements.subscription.status,
    className: "bg-[#F3EFEA] text-[#647068]",
  };

  const storageMb = Math.round((entitlements.usage.storageBytes / (1024 * 1024)) * 10) / 10;
  const storagePct =
    entitlements.limits.maxStorageMb > 0
      ? Math.min(100, Math.round((storageMb / entitlements.limits.maxStorageMb) * 100))
      : 0;
  const guestPct =
    entitlements.limits.maxGuests > 0
      ? Math.min(
          100,
          Math.round((entitlements.usage.guestCount / entitlements.limits.maxGuests) * 100)
        )
      : 0;

  async function handleCancel() {
    setBusyAction("cancel");
    try {
      const res = await fetch("/api/billing/subscription/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Dibatalkan melalui halaman Billing" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membatalkan langganan.");
      toast.success(data.message);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membatalkan langganan.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDowngrade() {
    setBusyAction("downgrade");
    try {
      const res = await fetch("/api/billing/subscription/downgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Downgrade ke paket Gratis" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal downgrade paket.");
      toast.success(data.message);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal downgrade paket.");
    } finally {
      setBusyAction(null);
    }
  }

  const featureItems = [
    { label: "Manajemen Mahar / Mas Kawin", enabled: entitlements.features.mahar },
    { label: "Manajemen Seserahan / Hantaran", enabled: entitlements.features.seserahan },
    { label: "Manajemen Vendor Privat", enabled: entitlements.features.vendors },
    { label: "Template Undangan Premium", enabled: entitlements.features.premiumInvitations },
    { label: "QR Check-in Hari-H", enabled: entitlements.features.qrCheckin },
    { label: "Denah Duduk Resepsi", enabled: entitlements.features.seating },
    { label: "Laporan & Ekspor Lanjutan", enabled: entitlements.features.advancedReports },
    { label: "Antrean WhatsApp Cloud API", enabled: entitlements.features.whatsappCloud },
  ];

  return (
    <div className="space-y-6">
      {/* Status & Expiration Warning */}
      {(entitlements.isExpired || entitlements.isGracePeriod) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {entitlements.isExpired
                  ? "Langganan Anda Telah Berakhir"
                  : "Langganan Anda Memasuki Masa Tenggang (Grace Period)"}
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Seluruh data persiapan pernikahan, tamu, vendor, mahar, dan galeri Anda tidak pernah dihapus. Perpanjang langganan untuk membuka kembali fitur penuh.
              </p>
            </div>
          </div>
          <Link href="/app/billing/plans">
            <Button size="sm">Perpanjang Sekarang</Button>
          </Link>
        </div>
      )}

      {/* Current Subscription Summary */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <Crown className="h-5 w-5 text-[#5C7C67]" />
                <h2 className="font-display text-2xl font-semibold text-[#1F2421]">
                  Paket {entitlements.plan.name}
                </h2>
                <Badge className={badge.className}>{badge.label}</Badge>
              </div>
              <p className="mt-1 text-sm text-[#647068]">
                {entitlements.plan.priceIdr === 0
                  ? "Gratis selamanya"
                  : `${formatIDR(entitlements.plan.priceIdr)} · ${entitlements.plan.billingInterval}`}
                {entitlements.effectivePlan.code !== entitlements.plan.code && (
                  <span className="ml-2 text-amber-700">
                    (Akses efektif saat ini: {entitlements.effectivePlan.name})
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link href="/app/billing/plans">
                <Button size="sm">
                  {entitlements.effectiveTier === "FREE" ? "Upgrade Paket" : "Ubah / Perpanjang Paket"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/app/billing/history">
                <Button variant="outline" size="sm">
                  <History className="h-4 w-4" />
                  Riwayat &amp; Invoice
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 border-t border-[#EFEAE2] pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-[#647068]">Tanggal Mulai</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#1F2421]">
                <Calendar className="h-3.5 w-3.5 text-[#5C7C67]" />
                {formatDateID(entitlements.subscription.startedAt)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#647068]">Tanggal Berakhir</p>
              <p className="mt-1 text-sm font-medium text-[#1F2421]">
                {entitlements.subscription.expiresAt
                  ? formatDateID(entitlements.subscription.expiresAt)
                  : "Selamanya (Lifetime)"}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#647068]">Perpanjangan Berikutnya</p>
              <p className="mt-1 text-sm font-medium text-[#1F2421]">
                {entitlements.subscription.renewsAt
                  ? formatDateID(entitlements.subscription.renewsAt)
                  : "-"}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#647068]">Batas Masa Tenggang</p>
              <p className="mt-1 text-sm font-medium text-[#1F2421]">
                {entitlements.subscription.gracePeriodEndsAt
                  ? formatDateID(entitlements.subscription.gracePeriodEndsAt)
                  : "-"}
              </p>
            </div>
          </div>

          {userRole === "OWNER" && entitlements.plan.tier !== "FREE" && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE2] pt-4 text-xs text-[#647068]">
              <span>Pengaturan langganan khusus Owner workspace:</span>
              <div className="flex flex-wrap gap-2">
                {entitlements.subscription.status !== "CANCELLED" &&
                  entitlements.subscription.status !== "EXPIRED" && (
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={busyAction === "cancel"}
                      onClick={handleCancel}
                    >
                      Batalkan Langganan
                    </Button>
                  )}
                <Button
                  variant="ghost"
                  size="sm"
                  isLoading={busyAction === "downgrade"}
                  onClick={handleDowngrade}
                >
                  Downgrade ke Gratis
                </Button>
              </div>
            </div>
          )}

          {userRole !== "OWNER" && (
            <p className="mt-5 border-t border-[#EFEAE2] pt-4 text-xs text-[#647068]">
              Anda masuk sebagai <strong>PARTNER</strong>. Perubahan paket atau pembayaran hanya dapat dilakukan oleh <strong>OWNER</strong> workspace.
            </p>
          )}
        </Card>

        {/* Quota Usage Card */}
        <Card className="p-6 space-y-5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#5C7C67]" />
            <h3 className="text-base font-semibold text-[#1F2421]">Penggunaan Kuota</h3>
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="text-[#647068]">Daftar Tamu</span>
              <span className="font-semibold text-[#1F2421]">
                {entitlements.usage.guestCount} /{" "}
                {entitlements.limits.maxGuests < 0 ? "Tanpa Batas" : entitlements.limits.maxGuests}
              </span>
            </div>
            <Progress value={entitlements.limits.maxGuests < 0 ? 15 : guestPct} />
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="text-[#647068]">Penyimpanan File</span>
              <span className="font-semibold text-[#1F2421]">
                {storageMb} MB / {entitlements.limits.maxStorageMb} MB
              </span>
            </div>
            <Progress value={storagePct} />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-[#647068]">Undangan Dipublikasikan</span>
              <span className="font-semibold text-[#1F2421]">
                {entitlements.usage.publishedInvitations} /{" "}
                {entitlements.limits.maxPublishedInvitations < 0
                  ? "Tanpa Batas"
                  : entitlements.limits.maxPublishedInvitations}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Entitlement Matrix */}
      <Card className="p-6">
        <h3 className="text-base font-semibold text-[#1F2421]">
          Hak Akses Fitur Paket {entitlements.effectivePlan.name}
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {featureItems.map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-2.5 rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            >
              {item.enabled ? (
                <CheckCircle2 className="h-4 w-4 text-[#5C7C67] shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-[#9EA69F] shrink-0" />
              )}
              <span className={item.enabled ? "text-[#1F2421]" : "text-[#8B948D]"}>
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
