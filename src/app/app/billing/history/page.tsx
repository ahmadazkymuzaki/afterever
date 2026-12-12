import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { BillingHistoryClient } from "@/components/app/billing-history-client";

export default async function BillingHistoryPage() {
  const { workspace } = await requireWorkspacePage();

  const [subscriptions, payments, invoices] = await Promise.all([
    prisma.subscription.findMany({
      where: { workspaceId: workspace.id },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payment.findMany({
      where: { workspaceId: workspace.id },
      include: {
        plan: { select: { name: true, code: true } },
        coupon: { select: { code: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.invoice.findMany({
      where: { workspaceId: workspace.id },
      include: {
        payment: {
          select: { orderId: true, provider: true, paymentMethod: true },
        },
      },
      orderBy: { issuedAt: "desc" },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Riwayat Langganan &amp; Pembayaran"
        description="Daftar lengkap riwayat paket, transaksi pembayaran, dan invoice resmi workspace Anda."
      />
      <BillingHistoryClient
        subscriptions={subscriptions.map((s) => ({
          id: s.id,
          status: s.status,
          isCurrent: s.isCurrent,
          startedAt: s.startedAt.toISOString(),
          expiresAt: s.expiresAt?.toISOString() ?? null,
          plan: {
            name: s.plan.name,
            code: s.plan.code,
            tier: s.plan.tier,
            priceIdr: s.plan.priceIdr,
          },
        }))}
        payments={payments.map((p) => ({
          id: p.id,
          orderId: p.orderId,
          provider: p.provider,
          paymentMethod: p.paymentMethod,
          amountIdr: p.amountIdr,
          discountIdr: p.discountIdr,
          finalAmountIdr: p.finalAmountIdr,
          status: p.status,
          paidAt: p.paidAt?.toISOString() ?? null,
          createdAt: p.createdAt.toISOString(),
          plan: p.plan,
          coupon: p.coupon,
        }))}
        invoices={invoices.map((i) => ({
          id: i.id,
          invoiceNumber: i.invoiceNumber,
          subtotalIdr: i.subtotalIdr,
          discountIdr: i.discountIdr,
          totalIdr: i.totalIdr,
          status: i.status,
          issuedAt: i.issuedAt.toISOString(),
          paidAt: i.paidAt?.toISOString() ?? null,
          notes: i.notes,
          payment: i.payment,
        }))}
      />
    </div>
  );
}
