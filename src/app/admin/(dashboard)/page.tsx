import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { AdminAnalyticsClient } from "@/components/admin/admin-analytics-client";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [
    totalUsers,
    suspendedUsers,
    totalWorkspaces,
    currentSubs,
    paidAgg,
    totalTransactions,
    recentRegistrations,
    recentPayments,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.weddingWorkspace.count(),
    prisma.subscription.findMany({
      where: { isCurrent: true },
      include: { plan: true },
    }),
    prisma.payment.aggregate({
      where: { status: "PAID" },
      _sum: { finalAmountIdr: true },
    }),
    prisma.payment.count(),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, name: true, email: true, status: true, createdAt: true },
    }),
    prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        workspace: { select: { name: true } },
        plan: { select: { name: true } },
      },
    }),
  ]);

  let activeSubscriptions = 0;
  let freeUsers = 0;
  let premiumUsers = 0;
  let lifetimeUsers = 0;
  let expiredSubscriptions = 0;
  let mrrIdr = 0;

  for (const sub of currentSubs) {
    const isPaidStatus =
      sub.status === "ACTIVE" || sub.status === "TRIAL" || sub.status === "PAST_DUE";
    if (isPaidStatus && sub.plan.tier !== "FREE") activeSubscriptions += 1;
    if (sub.status === "EXPIRED") expiredSubscriptions += 1;

    if (sub.plan.tier === "FREE" || sub.status === "EXPIRED") {
      freeUsers += 1;
    } else if (sub.plan.tier === "LIFETIME") {
      lifetimeUsers += 1;
      premiumUsers += 1;
    } else {
      premiumUsers += 1;
    }

    if (sub.status === "ACTIVE" && sub.plan.priceIdr > 0) {
      if (sub.plan.billingInterval === "MONTHLY") mrrIdr += sub.plan.priceIdr;
      else if (sub.plan.billingInterval === "YEARLY")
        mrrIdr += Math.round(sub.plan.priceIdr / 12);
    }
  }

  return (
    <div>
      <PageHeader
        title="Ringkasan Platform SaaS"
        description="Analitik pelanggan, workspace aktif, pendapatan berulang bulanan (MRR), dan transaksi pembayaran."
      />
      <AdminAnalyticsClient
        metrics={{
          totalUsers,
          suspendedUsers,
          totalWorkspaces,
          activeSubscriptions,
          freeUsers,
          premiumUsers,
          lifetimeUsers,
          expiredSubscriptions,
          mrrIdr,
          totalRevenueIdr: paidAgg._sum.finalAmountIdr ?? 0,
          totalTransactions,
        }}
        recentRegistrations={recentRegistrations.map((u) => ({
          ...u,
          createdAt: u.createdAt.toISOString(),
        }))}
        recentPayments={recentPayments.map((p) => ({
          id: p.id,
          orderId: p.orderId,
          provider: p.provider,
          finalAmountIdr: p.finalAmountIdr,
          status: p.status,
          createdAt: p.createdAt.toISOString(),
          workspace: p.workspace,
          plan: p.plan,
        }))}
      />
    </div>
  );
}
