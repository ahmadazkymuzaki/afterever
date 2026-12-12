import { startOfMonth, subMonths, format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { AdminPaymentsClient } from "@/components/admin/admin-payments-client";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const [allPayments, payments, webhookEvents, coupons] = await Promise.all([
    prisma.payment.findMany({
      select: {
        id: true,
        paymentMethod: true,
        paymentChannelName: true,
        finalAmountIdr: true,
        status: true,
        paidAt: true,
        createdAt: true,
      },
    }),
    prisma.payment.findMany({
      include: {
        workspace: {
          select: {
            name: true,
            subscriptions: {
              include: { plan: { select: { name: true, code: true } } },
              orderBy: { createdAt: "desc" },
              take: 5,
            },
          },
        },
        user: { select: { name: true, email: true } },
        plan: { select: { name: true, code: true } },
        coupon: { select: { code: true } },
        invoice: { select: { invoiceNumber: true, status: true } },
        webhookEvents: {
          orderBy: { receivedAt: "desc" },
          take: 10,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    prisma.paymentWebhookEvent.findMany({
      orderBy: { receivedAt: "desc" },
      take: 50,
    }),
    prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const monthStart = startOfMonth(new Date());
  let paidCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let totalRevenueIdr = 0;
  let monthlyRevenueIdr = 0;

  const channelMap = new Map<
    string,
    { channelCode: string; channelName: string; totalCount: number; paidCount: number; revenueIdr: number }
  >();

  for (const p of allPayments) {
    if (p.status === "PAID") {
      paidCount += 1;
      totalRevenueIdr += p.finalAmountIdr;
      if ((p.paidAt ?? p.createdAt) >= monthStart) {
        monthlyRevenueIdr += p.finalAmountIdr;
      }
    } else if (p.status === "PENDING") {
      pendingCount += 1;
    } else {
      failedCount += 1;
    }

    const prev = channelMap.get(p.paymentMethod) ?? {
      channelCode: p.paymentMethod,
      channelName: p.paymentChannelName || p.paymentMethod,
      totalCount: 0,
      paidCount: 0,
      revenueIdr: 0,
    };
    prev.totalCount += 1;
    if (p.status === "PAID") {
      prev.paidCount += 1;
      prev.revenueIdr += p.finalAmountIdr;
    }
    channelMap.set(p.paymentMethod, prev);
  }

  const monthlyRevenue: Array<{ month: string; revenueIdr: number; count: number }> = [];
  for (let i = 5; i >= 0; i--) {
    const mStart = startOfMonth(subMonths(new Date(), i));
    const mEnd = startOfMonth(subMonths(new Date(), i - 1));
    const paidInMonth = allPayments.filter(
      (p) =>
        p.status === "PAID" &&
        (p.paidAt ?? p.createdAt) >= mStart &&
        (p.paidAt ?? p.createdAt) < mEnd
    );
    monthlyRevenue.push({
      month: format(mStart, "MMM yyyy"),
      revenueIdr: paidInMonth.reduce((sum, p) => sum + p.finalAmountIdr, 0),
      count: paidInMonth.length,
    });
  }

  return (
    <div>
      <PageHeader
        title="Manajemen Pembayaran TriPay &amp; Kupon"
        description="Laporan pendapatan, breakdown channel TriPay, detail referensi transaksi, log callback, dan kupon promo."
      />
      <AdminPaymentsClient
        summary={{
          totalPayments: allPayments.length,
          paidCount,
          pendingCount,
          failedCount,
          totalRevenueIdr,
          monthlyRevenueIdr,
        }}
        channelBreakdown={Array.from(channelMap.values()).sort(
          (a, b) => b.revenueIdr - a.revenueIdr
        )}
        monthlyRevenue={monthlyRevenue}
        initialPayments={payments.map((p) => ({
          id: p.id,
          orderId: p.orderId,
          providerTransactionId: p.providerTransactionId,
          workspaceName: p.workspace.name,
          customerEmail: p.user?.email ?? null,
          planName: p.plan.name,
          provider: p.provider,
          paymentMethod: p.paymentMethod,
          paymentChannelName: p.paymentChannelName,
          paymentGroup: p.paymentGroup,
          amountIdr: p.amountIdr,
          discountIdr: p.discountIdr,
          feeCustomerIdr: p.feeCustomerIdr,
          finalAmountIdr: p.finalAmountIdr,
          status: p.status,
          invoiceNumber: p.invoice?.invoiceNumber ?? null,
          expiresAt: p.expiresAt?.toISOString() ?? null,
          paidAt: p.paidAt?.toISOString() ?? null,
          createdAt: p.createdAt.toISOString(),
          webhookEvents: p.webhookEvents.map((w) => ({
            id: w.id,
            signatureValid: w.signatureValid,
            processedStatus: w.processedStatus,
            errorMessage: w.errorMessage,
            receivedAt: w.receivedAt.toISOString(),
          })),
          subscriptionHistory: p.workspace.subscriptions.map((s) => ({
            id: s.id,
            planName: s.plan.name,
            status: s.status,
            startedAt: s.startedAt.toISOString(),
            expiresAt: s.expiresAt?.toISOString() ?? null,
          })),
        }))}
        webhookEvents={webhookEvents.map((e) => ({
          id: e.id,
          provider: e.provider,
          orderId: e.orderId,
          signatureValid: e.signatureValid,
          processedStatus: e.processedStatus,
          errorMessage: e.errorMessage,
          receivedAt: e.receivedAt.toISOString(),
        }))}
        initialCoupons={coupons}
      />
    </div>
  );
}
