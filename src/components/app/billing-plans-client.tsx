"use client";

import QRCode from "qrcode";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTimeID, formatIDR } from "@/lib/utils";
import type { TripayChannel, TripayInstructionGroup } from "@/lib/payments/types";

interface PlanEntitlement {
  id: string;
  featureKey: string;
  valueType: string;
  boolValue: boolean;
  intValue: number | null;
  label: string | null;
}

export interface PlanItem {
  id: string;
  code: string;
  tier: string;
  name: string;
  description: string | null;
  priceIdr: number;
  billingInterval: string;
  isPopular: boolean;
  entitlements: PlanEntitlement[];
}

interface PendingPaymentState {
  id: string;
  orderId: string;
  provider: string;
  paymentMethod: string;
  paymentChannelName: string | null;
  providerTransactionId: string | null;
  finalAmountIdr: number;
  feeCustomerIdr: number;
  vaNumber: string | null;
  qrisPayload: string | null;
  qrUrl: string | null;
  providerPaymentUrl: string | null;
  expiresAt: string | null;
  status: string;
  plan: { name: string; code: string };
}

export function BillingPlansClient({
  plans,
  currentPlanCode,
  userRole,
}: {
  plans: PlanItem[];
  currentPlanCode: string;
  userRole: "OWNER" | "PARTNER";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselected = searchParams.get("plan");

  const paidPlans = plans.filter((p) => p.priceIdr > 0);
  const [selectedCode, setSelectedCode] = useState<string>(
    paidPlans.find((p) => p.code === preselected)?.code ||
      paidPlans.find((p) => p.isPopular)?.code ||
      paidPlans[0]?.code ||
      ""
  );

  // Dynamic TriPay channels state
  const [channels, setChannels] = useState<TripayChannel[]>([]);
  const [tripayMode, setTripayMode] = useState<"sandbox" | "production">("sandbox");
  const [tripayConfigured, setTripayConfigured] = useState<boolean>(true);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [loadingChannels, setLoadingChannels] = useState<boolean>(true);
  const [selectedChannelCode, setSelectedChannelCode] = useState<string>("");

  const [couponCode, setCouponCode] = useState("");
  const [couponPreview, setCouponPreview] = useState<{
    code: string;
    discountIdr: number;
    finalAmountIdr: number;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  const [activePayment, setActivePayment] = useState<PendingPaymentState | null>(null);
  const [instructions, setInstructions] = useState<TripayInstructionGroup[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const selectedPlan = plans.find((p) => p.code === selectedCode) ?? paidPlans[0];

  async function loadChannels() {
    setLoadingChannels(true);
    try {
      const res = await fetch("/api/billing/channels", { cache: "no-store" });
      const data = await res.json();
      setTripayConfigured(Boolean(data.configured));
      setTripayMode(data.mode === "production" ? "production" : "sandbox");
      setChannelError(data.error || null);
      const list: TripayChannel[] = Array.isArray(data.channels) ? data.channels : [];
      setChannels(list);
      if (list.length > 0 && !list.some((c) => c.code === selectedChannelCode)) {
        setSelectedChannelCode(list[0]!.code);
      }
    } catch {
      setChannelError("Gagal memuat daftar channel pembayaran TriPay.");
    } finally {
      setLoadingChannels(false);
    }
  }

  useEffect(() => {
    loadChannels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setCouponPreview(null);
  }, [selectedCode]);

  useEffect(() => {
    if (activePayment?.qrUrl) {
      setQrDataUrl(activePayment.qrUrl);
    } else if (activePayment?.qrisPayload) {
      QRCode.toDataURL(activePayment.qrisPayload, { width: 220, margin: 1 })
        .then(setQrDataUrl)
        .catch(() => setQrDataUrl(null));
    } else {
      setQrDataUrl(null);
    }
  }, [activePayment?.qrUrl, activePayment?.qrisPayload]);

  async function handleValidateCoupon() {
    if (!selectedPlan || !couponCode.trim()) return;
    setValidatingCoupon(true);
    try {
      const res = await fetch("/api/billing/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode.trim(),
          planCode: selectedPlan.code,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kupon tidak valid.");
      setCouponPreview({
        code: data.code,
        discountIdr: data.discountIdr,
        finalAmountIdr: data.finalAmountIdr,
      });
      toast.success(`Kupon ${data.code} berhasil diterapkan!`);
    } catch (err) {
      setCouponPreview(null);
      toast.error(err instanceof Error ? err.message : "Kupon tidak valid.");
    } finally {
      setValidatingCoupon(false);
    }
  }

  async function handleCheckout() {
    if (!selectedPlan) return;
    const totalToPay = couponPreview?.finalAmountIdr ?? selectedPlan.priceIdr;
    if (totalToPay > 0 && !selectedChannelCode) {
      toast.error("Pilih salah satu channel pembayaran TriPay yang tersedia.");
      return;
    }

    setCheckingOut(true);
    try {
      const idempotencyKey = `${selectedPlan.code}-${selectedChannelCode || "FREE"}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planCode: selectedPlan.code,
          paymentMethod: selectedChannelCode || "COUPON_FREE",
          couponCode: couponPreview?.code || couponCode.trim() || undefined,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat transaksi TriPay.");

      if (data.immediateActivation) {
        toast.success(`Paket ${selectedPlan.name} berhasil diaktifkan!`);
        router.push("/app/billing");
        router.refresh();
        return;
      }

      setActivePayment({
        ...data.payment,
        plan: { name: data.plan.name, code: data.plan.code },
      });
      setInstructions(Array.isArray(data.instructions) ? data.instructions : []);
      toast.success(
        "Transaksi Closed Payment TriPay dibuat. Selesaikan pembayaran sebelum batas waktu."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat checkout.");
    } finally {
      setCheckingOut(false);
    }
  }

  async function handleSyncStatus() {
    if (!activePayment) return;
    setRefreshingStatus(true);
    try {
      const res = await fetch(`/api/billing/payments/${activePayment.id}/sync`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal sinkronisasi dengan TriPay.");
      setActivePayment(data.payment);
      if (Array.isArray(data.instructions) && data.instructions.length > 0) {
        setInstructions(data.instructions);
      }
      if (data.payment.status === "PAID") {
        toast.success("Pembayaran terkonfirmasi PAID oleh TriPay! Paket Anda kini aktif.");
        router.push("/app/billing");
        router.refresh();
      } else {
        toast.info(`Status transaksi di TriPay saat ini: ${data.payment.status}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memeriksa status TriPay.");
    } finally {
      setRefreshingStatus(false);
    }
  }

  const groupedChannels = channels.reduce<Record<string, TripayChannel[]>>((acc, ch) => {
    const key = ch.group || "Lainnya";
    if (!acc[key]) acc[key] = [];
    acc[key]!.push(ch);
    return acc;
  }, {});

  const totalOrderAmount = couponPreview?.finalAmountIdr ?? selectedPlan?.priceIdr ?? 0;

  return (
    <div className="space-y-8">
      {/* Plan Cards */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const isCurrent = plan.code === currentPlanCode;
          const isSelected = plan.code === selectedPlan?.code;
          const isPaid = plan.priceIdr > 0;

          return (
            <Card
              key={plan.id}
              className={`flex flex-col justify-between p-6 transition-all ${
                isSelected && isPaid
                  ? "border-[#5C7C67] ring-2 ring-[#5C7C67]/30"
                  : "border-[#E8DFD3]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5C7C67]">
                    {plan.tier}
                  </span>
                  {plan.isPopular && (
                    <Badge className="bg-[#5C7C67] text-white">
                      <Sparkles className="h-3 w-3" />
                      Populer
                    </Badge>
                  )}
                </div>

                <h3 className="mt-2 font-display text-2xl font-semibold text-[#1F2421]">
                  {plan.name}
                </h3>

                <div className="mt-3">
                  <span className="font-display text-3xl font-semibold text-[#1F2421]">
                    {plan.priceIdr === 0 ? "Gratis" : formatIDR(plan.priceIdr)}
                  </span>
                  {plan.priceIdr > 0 && (
                    <span className="text-xs text-[#647068]">
                      {plan.billingInterval === "MONTHLY"
                        ? " / bulan"
                        : plan.billingInterval === "YEARLY"
                          ? " / tahun"
                          : " sekali bayar"}
                    </span>
                  )}
                </div>

                {plan.description && (
                  <p className="mt-2 text-xs leading-relaxed text-[#647068]">
                    {plan.description}
                  </p>
                )}

                <ul className="mt-4 space-y-2 border-t border-[#EFEAE2] pt-4 text-xs">
                  {plan.entitlements
                    .filter((e) => e.valueType === "LIMIT" || e.boolValue)
                    .map((ent) => (
                      <li key={ent.id} className="flex items-start gap-2 text-[#1F2421]">
                        <Check className="h-3.5 w-3.5 text-[#5C7C67] shrink-0 mt-0.5" />
                        <span>{ent.label || ent.featureKey}</span>
                      </li>
                    ))}
                </ul>
              </div>

              <div className="mt-6">
                {isPaid ? (
                  <Button
                    variant={isSelected ? "default" : "outline"}
                    className="w-full"
                    disabled={userRole !== "OWNER"}
                    onClick={() => {
                      setSelectedCode(plan.code);
                      setActivePayment(null);
                      setInstructions([]);
                    }}
                  >
                    {isCurrent
                      ? "Perpanjang Paket Ini"
                      : isSelected
                        ? "Terpilih untuk Checkout"
                        : "Pilih Paket"}
                  </Button>
                ) : (
                  <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] py-2 text-center text-xs font-medium text-[#647068]">
                    {isCurrent ? "Paket Aktif Saat Ini" : "Paket Dasar Bawaan"}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* TriPay Checkout Section */}
      {selectedPlan && selectedPlan.priceIdr > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-[#5C7C67]" />
                <h2 className="font-display text-2xl font-semibold text-[#1F2421]">
                  Checkout Paket {selectedPlan.name} via TriPay
                </h2>
              </div>
              <Badge className="bg-[#F3EFEA] text-[#476251]">
                Mode: {tripayMode.toUpperCase()}
              </Badge>
            </div>

            {userRole !== "OWNER" ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Hanya <strong>OWNER</strong> workspace yang dapat melakukan pembayaran langganan. Minta pasangan Anda yang berstatus Owner untuk menyelesaikan checkout.
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>1. Pilih Metode / Channel Pembayaran Aktif (TriPay API)</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={loadChannels}
                      isLoading={loadingChannels}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Muat Ulang
                    </Button>
                  </div>

                  {!tripayConfigured || channelError ? (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                      <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          Channel TriPay Tidak Dapat Dimuat
                        </p>
                        <p className="mt-1">
                          {channelError ||
                            "Layanan pembayaran sedang dalam konfigurasi atau pemeliharaan. Silakan hubungi tim dukungan."}
                        </p>
                      </div>
                    </div>
                  ) : loadingChannels ? (
                    <p className="text-xs text-[#647068]">
                      Mengambil daftar channel pembayaran aktif dari TriPay...
                    </p>
                  ) : channels.length === 0 ? (
                    <p className="text-xs text-[#647068]">
                      Tidak ada channel pembayaran yang aktif pada akun merchant TriPay Anda.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {Object.entries(groupedChannels).map(([groupName, groupItems]) => (
                        <div key={groupName} className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
                            {groupName}
                          </p>
                          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                            {groupItems.map((ch) => {
                              const active = selectedChannelCode === ch.code;
                              return (
                                <button
                                  key={ch.code}
                                  type="button"
                                  onClick={() => setSelectedChannelCode(ch.code)}
                                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                                    active
                                      ? "border-[#5C7C67] bg-[#EBF1EC]/70 ring-1 ring-[#5C7C67]"
                                      : "border-[#E8DFD3] bg-[#FAF8F5] hover:border-[#5C7C67]/60"
                                  }`}
                                >
                                  {ch.iconUrl && (
                                    <img
                                      src={ch.iconUrl}
                                      alt={ch.name}
                                      className="h-7 w-11 object-contain rounded bg-white p-0.5 border border-[#EFEAE2]"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-[#1F2421]">
                                      {ch.name}
                                    </p>
                                    <p className="text-[10px] text-[#647068]">
                                      {ch.code}
                                      {ch.feeCustomer.flat > 0 || ch.feeCustomer.percent > 0
                                        ? ` · Fee ${ch.feeCustomer.flat > 0 ? formatIDR(ch.feeCustomer.flat) : ""}${ch.feeCustomer.percent > 0 ? ` ${ch.feeCustomer.percent}%` : ""}`
                                        : " · Bebas biaya admin"}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="couponInput">2. Kode Promo / Kupon (Opsional)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="couponInput"
                      placeholder="Contoh: NIKAHBAHAGIA"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      isLoading={validatingCoupon}
                      onClick={handleValidateCoupon}
                    >
                      <Tag className="h-4 w-4" />
                      Terapkan
                    </Button>
                  </div>
                  {couponPreview && (
                    <p className="text-xs font-medium text-[#476251]">
                      Kupon <strong>{couponPreview.code}</strong> aktif: hemat{" "}
                      {formatIDR(couponPreview.discountIdr)}!
                    </p>
                  )}
                </div>
              </>
            )}
          </Card>

          {/* Order Summary & TriPay Instructions */}
          <Card className="p-6 space-y-5">
            <h3 className="text-base font-semibold text-[#1F2421]">Ringkasan Tagihan</h3>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#647068]">Paket</span>
                <span className="font-medium text-[#1F2421]">{selectedPlan.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#647068]">Harga Server</span>
                <span>{formatIDR(selectedPlan.priceIdr)}</span>
              </div>
              {couponPreview && (
                <div className="flex justify-between text-[#476251]">
                  <span>Diskon ({couponPreview.code})</span>
                  <span>-{formatIDR(couponPreview.discountIdr)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#EFEAE2] pt-3 text-base font-semibold text-[#1F2421]">
                <span>Total Tagihan</span>
                <span className="text-[#476251]">{formatIDR(totalOrderAmount)}</span>
              </div>
            </div>

            {userRole === "OWNER" && !activePayment && (
              <Button
                className="w-full"
                isLoading={checkingOut}
                disabled={totalOrderAmount > 0 && (!tripayConfigured || !selectedChannelCode)}
                onClick={handleCheckout}
              >
                Bayar dengan TriPay
              </Button>
            )}

            {activePayment && (
              <div className="space-y-3 rounded-2xl border border-[#D4E2D7] bg-[#FAF8F5] p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#1F2421]">
                      Ref Merchant: <span className="font-mono">{activePayment.orderId}</span>
                    </p>
                    {activePayment.providerTransactionId && (
                      <p className="text-[11px] text-[#647068]">
                        Ref TriPay:{" "}
                        <span className="font-mono">{activePayment.providerTransactionId}</span>
                      </p>
                    )}
                  </div>
                  <Badge
                    className={
                      activePayment.status === "PAID"
                        ? "bg-[#EBF1EC] text-[#476251]"
                        : activePayment.status === "PENDING"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-rose-50 text-rose-700"
                    }
                  >
                    {activePayment.status === "PAID" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {activePayment.status}
                  </Badge>
                </div>

                <p className="text-[#647068]">
                  Channel: <strong>{activePayment.paymentChannelName || activePayment.paymentMethod}</strong> · Total:{" "}
                  <strong>{formatIDR(activePayment.finalAmountIdr)}</strong>
                </p>

                {activePayment.vaNumber && (
                  <div className="rounded-xl border border-[#E8DFD3] bg-white p-3">
                    <p className="text-[#647068]">Nomor Virtual Account / Kode Pembayaran:</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <code className="text-sm font-bold text-[#1F2421]">
                        {activePayment.vaNumber}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(activePayment.vaNumber!);
                          toast.success("Kode pembayaran disalin.");
                        }}
                        className="rounded p-1 text-[#5C7C67] hover:bg-[#EBF1EC]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {qrDataUrl && (
                  <div className="flex flex-col items-center rounded-xl border border-[#E8DFD3] bg-white p-3">
                    <img src={qrDataUrl} alt="QRIS TriPay" className="h-44 w-44" />
                    <p className="mt-1 text-[11px] text-[#647068]">
                      Scan QRIS melalui aplikasi bank atau e-wallet Anda
                    </p>
                  </div>
                )}

                {activePayment.providerPaymentUrl && (
                  <a
                    href={activePayment.providerPaymentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#5C7C67] bg-white py-2 font-semibold text-[#476251] hover:bg-[#EBF1EC]/50"
                  >
                    Buka Halaman Checkout TriPay
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                {activePayment.expiresAt && (
                  <p className="text-[#647068]">
                    Batas bayar: {formatDateTimeID(activePayment.expiresAt)}
                  </p>
                )}

                {instructions.length > 0 && (
                  <div className="space-y-2 border-t border-[#E8DFD3] pt-3">
                    <p className="font-semibold text-[#1F2421]">Instruksi Pembayaran:</p>
                    {instructions.map((grp) => (
                      <details key={grp.title} className="rounded-lg bg-white p-2 border border-[#EFEAE2]">
                        <summary className="cursor-pointer font-medium text-[#1F2421]">
                          {grp.title}
                        </summary>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] text-[#647068]">
                          {grp.steps.map((step, idx) => (
                            <li key={idx}>{step.replace(/<[^>]+>/g, "")}</li>
                          ))}
                        </ol>
                      </details>
                    ))}
                  </div>
                )}

                <p className="text-[11px] text-[#647068]">
                  Langganan hanya aktif setelah callback resmi TriPay atau verifikasi API server menyatakan transaksi <strong>PAID</strong>.
                </p>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  isLoading={refreshingStatus}
                  onClick={handleSyncStatus}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Cek &amp; Sinkronkan Status TriPay
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
