"use client";

import Link from "next/link";
import { ArrowLeft, FileText, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateID, formatDateTimeID, formatIDR } from "@/lib/utils";

interface SubscriptionRow {
  id: string;
  status: string;
  isCurrent: boolean;
  startedAt: string;
  expiresAt: string | null;
  plan: { name: string; code: string; tier: string; priceIdr: number };
}

interface PaymentRow {
  id: string;
  orderId: string;
  provider: string;
  paymentMethod: string;
  amountIdr: number;
  discountIdr: number;
  finalAmountIdr: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  plan: { name: string; code: string };
  coupon: { code: string } | null;
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  subtotalIdr: number;
  discountIdr: number;
  totalIdr: number;
  status: string;
  issuedAt: string;
  paidAt: string | null;
  notes: string | null;
  payment: { orderId: string; provider: string; paymentMethod: string } | null;
}

export function BillingHistoryClient({
  subscriptions,
  payments,
  invoices,
}: {
  subscriptions: SubscriptionRow[];
  payments: PaymentRow[];
  invoices: InvoiceRow[];
}) {
  return (
    <div className="space-y-6">
      <div className="no-print flex items-center justify-between gap-3">
        <Link href="/app/billing">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Billing
          </Button>
        </Link>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Cetak Riwayat
        </Button>
      </div>

      <Tabs defaultValue="payments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="payments">Pembayaran ({payments.length})</TabsTrigger>
          <TabsTrigger value="subscriptions">Langganan ({subscriptions.length})</TabsTrigger>
          <TabsTrigger value="invoices">Invoice ({invoices.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="payments">
          <Card className="overflow-x-auto p-4">
            {payments.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#647068]">
                Belum ada transaksi pembayaran pada workspace ini.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
                    <th className="py-2.5 pr-4">Order ID</th>
                    <th className="py-2.5 pr-4">Paket</th>
                    <th className="py-2.5 pr-4">Gateway</th>
                    <th className="py-2.5 pr-4">Total</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Tanggal</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-b border-[#EFEAE2]/70">
                      <td className="py-3 pr-4 font-mono text-xs">{p.orderId}</td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#1F2421]">{p.plan.name}</p>
                        {p.coupon && (
                          <p className="text-[11px] text-[#5C7C67]">Kupon: {p.coupon.code}</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#647068]">
                        {p.provider} · {p.paymentMethod}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#1F2421]">
                        {formatIDR(p.finalAmountIdr)}
                      </td>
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
                      <td className="py-3 text-xs text-[#647068]">
                        {formatDateTimeID(p.paidAt || p.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="subscriptions">
          <Card className="overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
                  <th className="py-2.5 pr-4">Paket</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Mulai</th>
                  <th className="py-2.5">Berakhir</th>
                </tr>
              </thead>
              <tbody>
                {subscriptions.map((s) => (
                  <tr key={s.id} className="border-b border-[#EFEAE2]/70">
                    <td className="py-3 pr-4">
                      <span className="font-medium text-[#1F2421]">{s.plan.name}</span>
                      {s.isCurrent && (
                        <Badge className="ml-2 bg-[#EBF1EC] text-[#476251]">Aktif</Badge>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs">{s.status}</td>
                    <td className="py-3 pr-4 text-xs text-[#647068]">
                      {formatDateID(s.startedAt)}
                    </td>
                    <td className="py-3 text-xs text-[#647068]">
                      {s.expiresAt ? formatDateID(s.expiresAt) : "Lifetime"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="invoices">
          <div className="grid gap-4 sm:grid-cols-2">
            {invoices.length === 0 ? (
              <Card className="p-6 text-sm text-[#647068] sm:col-span-2 text-center">
                Belum ada invoice diterbitkan.
              </Card>
            ) : (
              invoices.map((inv) => (
                <Card key={inv.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#1F2421]">
                        <FileText className="h-3.5 w-3.5 text-[#5C7C67]" />
                        {inv.invoiceNumber}
                      </p>
                      <p className="text-[11px] text-[#647068]">
                        Diterbitkan: {formatDateID(inv.issuedAt)}
                      </p>
                    </div>
                    <Badge
                      className={
                        inv.status === "PAID"
                          ? "bg-[#EBF1EC] text-[#476251]"
                          : "bg-amber-50 text-amber-800"
                      }
                    >
                      {inv.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#647068]">{inv.notes}</p>
                  <div className="flex justify-between border-t border-[#EFEAE2] pt-2 text-sm font-semibold text-[#1F2421]">
                    <span>Total</span>
                    <span>{formatIDR(inv.totalIdr)}</span>
                  </div>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
