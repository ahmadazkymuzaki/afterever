"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Plus,
  Trash2,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateID, formatDateTimeID, formatIDR } from "@/lib/utils";

export interface PaymentSummaryMetrics {
  totalPayments: number;
  paidCount: number;
  pendingCount: number;
  failedCount: number;
  totalRevenueIdr: number;
  monthlyRevenueIdr: number;
}

export interface ChannelBreakdownRow {
  channelCode: string;
  channelName: string;
  totalCount: number;
  paidCount: number;
  revenueIdr: number;
}

export interface MonthlyRevenuePoint {
  month: string;
  revenueIdr: number;
  count: number;
}

export interface AdminPaymentRow {
  id: string;
  orderId: string;
  providerTransactionId: string | null;
  workspaceName: string;
  customerEmail: string | null;
  planName: string;
  provider: string;
  paymentMethod: string;
  paymentChannelName: string | null;
  paymentGroup: string | null;
  amountIdr: number;
  discountIdr: number;
  feeCustomerIdr: number;
  finalAmountIdr: number;
  status: string;
  invoiceNumber: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  webhookEvents: Array<{
    id: string;
    signatureValid: boolean;
    processedStatus: string;
    errorMessage: string | null;
    receivedAt: string;
  }>;
  subscriptionHistory: Array<{
    id: string;
    planName: string;
    status: string;
    startedAt: string;
    expiresAt: string | null;
  }>;
}

export interface WebhookEventRow {
  id: string;
  provider: string;
  orderId: string | null;
  signatureValid: boolean;
  processedStatus: string;
  errorMessage: string | null;
  receivedAt: string;
}

export interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  maxDiscountIdr: number | null;
  minPurchaseIdr: number;
  maxRedemptions: number | null;
  redemptionCount: number;
  isActive: boolean;
}

export function AdminPaymentsClient({
  summary,
  channelBreakdown,
  monthlyRevenue,
  initialPayments,
  webhookEvents,
  initialCoupons,
}: {
  summary: PaymentSummaryMetrics;
  channelBreakdown: ChannelBreakdownRow[];
  monthlyRevenue: MonthlyRevenuePoint[];
  initialPayments: AdminPaymentRow[];
  webhookEvents: WebhookEventRow[];
  initialCoupons: CouponRow[];
}) {
  const [payments, setPayments] = useState(initialPayments);
  const [coupons, setCoupons] = useState(initialCoupons);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detailPayment, setDetailPayment] = useState<AdminPaymentRow | null>(null);

  // Coupon form
  const [code, setCode] = useState("");
  const [desc, setDesc] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("15");
  const [maxDiscountIdr, setMaxDiscountIdr] = useState("150000");
  const [creatingCoupon, setCreatingCoupon] = useState(false);

  async function reconcile(id: string, action: "MARK_PAID" | "REFUND" | "CANCEL") {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/payments/${id}/reconcile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses transaksi.");

      const nextStatus =
        action === "MARK_PAID" ? "PAID" : action === "REFUND" ? "REFUNDED" : "CANCELLED";
      setPayments((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: nextStatus } : p))
      );
      toast.success(`Transaksi diperbarui menjadi ${nextStatus}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui transaksi.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    setCreatingCoupon(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          description: desc,
          discountType,
          discountValue: Number(discountValue),
          maxDiscountIdr: maxDiscountIdr ? Number(maxDiscountIdr) : null,
          minPurchaseIdr: 0,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat kupon.");
      setCoupons((prev) => [data.coupon, ...prev]);
      setCode("");
      setDesc("");
      toast.success(`Kupon ${data.coupon.code} berhasil dibuat.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat kupon.");
    } finally {
      setCreatingCoupon(false);
    }
  }

  async function toggleCoupon(c: CouponRow) {
    const res = await fetch(`/api/admin/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    const data = await res.json();
    if (res.ok) {
      setCoupons((prev) => prev.map((x) => (x.id === c.id ? data.coupon : x)));
      toast.success(`Kupon ${c.code} diperbarui.`);
    }
  }

  async function deleteCoupon(id: string) {
    const res = await fetch(`/api/admin/coupons/${id}`, { method: "DELETE" });
    if (res.ok) {
      setCoupons((prev) => prev.filter((x) => x.id !== id));
      toast.success("Kupon dihapus.");
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Transaksi"
          value={String(summary.totalPayments)}
          icon={CreditCard}
        />
        <StatCard
          label="Pembayaran Berhasil"
          value={String(summary.paidCount)}
          icon={CheckCircle2}
        />
        <StatCard
          label="Menunggu Bayar"
          value={String(summary.pendingCount)}
          icon={Clock}
        />
        <StatCard
          label="Gagal / Kedaluwarsa"
          value={String(summary.failedCount)}
          icon={XCircle}
        />
        <StatCard
          label="Total Pendapatan"
          value={formatIDR(summary.totalRevenueIdr)}
          hint={`Bulan ini: ${formatIDR(summary.monthlyRevenueIdr)}`}
          icon={TrendingUp}
        />
      </div>

      {/* Revenue Report & Channel Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-[#1F2421]">
            Laporan Pendapatan Bulanan (IDR)
          </h3>
          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRevenue}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenueIdr" fill="#5C7C67" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-x-auto p-5">
          <h3 className="text-sm font-semibold text-[#1F2421]">
            Breakdown Channel Pembayaran TriPay
          </h3>
          <table className="mt-3 w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EFEAE2] text-[#647068]">
                <th className="py-2 pr-3">Channel</th>
                <th className="py-2 pr-3">Transaksi</th>
                <th className="py-2 pr-3">Lunas</th>
                <th className="py-2">Pendapatan</th>
              </tr>
            </thead>
            <tbody>
              {channelBreakdown.map((ch) => (
                <tr key={ch.channelCode} className="border-b border-[#EFEAE2]/60">
                  <td className="py-2.5 pr-3 font-medium text-[#1F2421]">
                    {ch.channelName}{" "}
                    <span className="font-mono text-[10px] text-[#8B948D]">
                      ({ch.channelCode})
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">{ch.totalCount}</td>
                  <td className="py-2.5 pr-3">{ch.paidCount}</td>
                  <td className="py-2.5 font-semibold text-[#476251]">
                    {formatIDR(ch.revenueIdr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="payments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="payments">Transaksi ({payments.length})</TabsTrigger>
          <TabsTrigger value="webhooks">Log Callback TriPay ({webhookEvents.length})</TabsTrigger>
          <TabsTrigger value="coupons">Kupon Promo ({coupons.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="payments">
          <Card className="overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
                  <th className="py-2.5 pr-4">Ref Merchant / TriPay</th>
                  <th className="py-2.5 pr-4">Workspace &amp; Paket</th>
                  <th className="py-2.5 pr-4">Channel TriPay</th>
                  <th className="py-2.5 pr-4">Nominal</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Waktu</th>
                  <th className="py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-[#EFEAE2]/70">
                    <td className="py-3 pr-4">
                      <p className="font-mono text-xs font-semibold text-[#1F2421]">
                        {p.orderId}
                      </p>
                      {p.providerTransactionId && (
                        <p className="font-mono text-[11px] text-[#647068]">
                          {p.providerTransactionId}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-[#1F2421]">{p.workspaceName}</p>
                      <p className="text-xs text-[#647068]">{p.planName}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#647068]">
                      {p.paymentChannelName || p.paymentMethod}
                    </td>
                    <td className="py-3 pr-4 font-semibold">{formatIDR(p.finalAmountIdr)}</td>
                    <td className="py-3 pr-4">
                      <Badge
                        className={
                          p.status === "PAID"
                            ? "bg-[#EBF1EC] text-[#476251]"
                            : p.status === "PENDING"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
                        }
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#647068]">
                      {formatDateTimeID(p.createdAt)}
                    </td>
                    <td className="py-3 flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDetailPayment(p)}
                        title="Detail Transaksi"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {p.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            isLoading={busyId === p.id}
                            onClick={() => reconcile(p.id, "MARK_PAID")}
                          >
                            Tandai Lunas
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            isLoading={busyId === p.id}
                            onClick={() => reconcile(p.id, "CANCEL")}
                          >
                            Batalkan
                          </Button>
                        </>
                      )}
                      {p.status === "PAID" && (
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={busyId === p.id}
                          onClick={() => reconcile(p.id, "REFUND")}
                        >
                          Refund
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="webhooks">
          <Card className="overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
                  <th className="py-2.5 pr-4">Gateway</th>
                  <th className="py-2.5 pr-4">Merchant Ref</th>
                  <th className="py-2.5 pr-4">Signature</th>
                  <th className="py-2.5 pr-4">Hasil</th>
                  <th className="py-2.5">Waktu</th>
                </tr>
              </thead>
              <tbody>
                {webhookEvents.map((ev) => (
                  <tr key={ev.id} className="border-b border-[#EFEAE2]/70">
                    <td className="py-3 pr-4 font-semibold">{ev.provider}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{ev.orderId || "-"}</td>
                    <td className="py-3 pr-4">
                      <Badge
                        className={
                          ev.signatureValid
                            ? "bg-[#EBF1EC] text-[#476251]"
                            : "bg-rose-50 text-rose-700"
                        }
                      >
                        {ev.signatureValid ? "VALID" : "INVALID"}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      <span>{ev.processedStatus}</span>
                      {ev.errorMessage && (
                        <p className="text-[11px] text-rose-700">{ev.errorMessage}</p>
                      )}
                    </td>
                    <td className="py-3 text-xs text-[#647068]">
                      {formatDateTimeID(ev.receivedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="coupons" className="space-y-5">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-[#1F2421]">Buat Kupon Promo Baru</h3>
            <form onSubmit={handleCreateCoupon} className="mt-4 grid gap-3 sm:grid-cols-5">
              <div>
                <Label>Kode</Label>
                <Input
                  required
                  placeholder="WEDDING25"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
              </div>
              <div>
                <Label>Tipe</Label>
                <Select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED")}
                >
                  <option value="PERCENT">Persen (%)</option>
                  <option value="FIXED">Nominal (IDR)</option>
                </Select>
              </div>
              <div>
                <Label>Nilai</Label>
                <Input
                  type="number"
                  required
                  min={1}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </div>
              <div>
                <Label>Maks Diskon (IDR)</Label>
                <Input
                  type="number"
                  value={maxDiscountIdr}
                  onChange={(e) => setMaxDiscountIdr(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full" isLoading={creatingCoupon}>
                  <Plus className="h-4 w-4" />
                  Tambah
                </Button>
              </div>
              <div className="sm:col-span-5">
                <Input
                  placeholder="Deskripsi promo (opsional)"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </div>
            </form>
          </Card>

          <Card className="overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
                  <th className="py-2.5 pr-4">Kode</th>
                  <th className="py-2.5 pr-4">Diskon</th>
                  <th className="py-2.5 pr-4">Pemakaian</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id} className="border-b border-[#EFEAE2]/70">
                    <td className="py-3 pr-4">
                      <p className="font-mono font-semibold text-[#1F2421]">{c.code}</p>
                      {c.description && <p className="text-xs text-[#647068]">{c.description}</p>}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {c.discountType === "PERCENT"
                        ? `${c.discountValue}%`
                        : formatIDR(c.discountValue)}
                      {c.maxDiscountIdr ? ` (maks ${formatIDR(c.maxDiscountIdr)})` : ""}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {c.redemptionCount} / {c.maxRedemptions ?? "∞"}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge
                        className={
                          c.isActive
                            ? "bg-[#EBF1EC] text-[#476251]"
                            : "bg-stone-100 text-stone-600"
                        }
                      >
                        {c.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="py-3 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => toggleCoupon(c)}>
                        {c.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteCoupon(c.id)}
                        title="Hapus kupon"
                      >
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Payment Detail Modal */}
      {detailPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-[#EFEAE2] pb-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#1F2421]">
                  Detail Transaksi {detailPayment.orderId}
                </h3>
                <p className="text-xs text-[#647068]">
                  TriPay Ref: {detailPayment.providerTransactionId || "-"} · Invoice:{" "}
                  {detailPayment.invoiceNumber || "-"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailPayment(null)}
                className="rounded-lg p-1 text-[#647068] hover:bg-[#F3EFEA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <span className="text-[#647068]">Workspace:</span>{" "}
                <strong className="text-[#1F2421]">{detailPayment.workspaceName}</strong>
              </div>
              <div>
                <span className="text-[#647068]">Email Pelanggan:</span>{" "}
                <strong className="text-[#1F2421]">{detailPayment.customerEmail || "-"}</strong>
              </div>
              <div>
                <span className="text-[#647068]">Channel Pembayaran:</span>{" "}
                <strong>
                  {detailPayment.paymentChannelName || detailPayment.paymentMethod}
                  {detailPayment.paymentGroup ? ` (${detailPayment.paymentGroup})` : ""}
                </strong>
              </div>
              <div>
                <span className="text-[#647068]">Status:</span>{" "}
                <strong>{detailPayment.status}</strong>
              </div>
              <div>
                <span className="text-[#647068]">Harga Paket:</span>{" "}
                <strong>{formatIDR(detailPayment.amountIdr)}</strong>
              </div>
              <div>
                <span className="text-[#647068]">Diskon Kupon:</span>{" "}
                <strong>{formatIDR(detailPayment.discountIdr)}</strong>
              </div>
              <div>
                <span className="text-[#647068]">Final Tagihan:</span>{" "}
                <strong>{formatIDR(detailPayment.finalAmountIdr)}</strong>
              </div>
              <div>
                <span className="text-[#647068]">Tanggal Bayar:</span>{" "}
                <strong>
                  {detailPayment.paidAt ? formatDateTimeID(detailPayment.paidAt) : "-"}
                </strong>
              </div>
            </div>

            <div className="border-t border-[#EFEAE2] pt-3">
              <p className="text-xs font-semibold text-[#1F2421]">
                Riwayat Verifikasi Callback TriPay ({detailPayment.webhookEvents.length})
              </p>
              {detailPayment.webhookEvents.length === 0 ? (
                <p className="mt-1 text-xs text-[#647068]">Belum ada event callback.</p>
              ) : (
                <div className="mt-2 space-y-1.5 text-xs">
                  {detailPayment.webhookEvents.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-lg bg-[#FAF8F5] px-3 py-2"
                    >
                      <span>
                        Sig: <strong>{w.signatureValid ? "VALID" : "INVALID"}</strong> ·{" "}
                        {w.processedStatus}
                        {w.errorMessage ? ` (${w.errorMessage})` : ""}
                      </span>
                      <span className="text-[#647068]">{formatDateTimeID(w.receivedAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-[#EFEAE2] pt-3">
              <p className="text-xs font-semibold text-[#1F2421]">
                Riwayat Langganan Workspace ({detailPayment.subscriptionHistory.length})
              </p>
              <div className="mt-2 space-y-1.5 text-xs">
                {detailPayment.subscriptionHistory.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg bg-[#FAF8F5] px-3 py-2"
                  >
                    <span>
                      <strong>{s.planName}</strong> · {s.status}
                    </span>
                    <span className="text-[#647068]">
                      {formatDateID(s.startedAt)} —{" "}
                      {s.expiresAt ? formatDateID(s.expiresAt) : "Lifetime"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
