import { NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireSuperAdminApi();

    const [
      totalUsers,
      suspendedUsers,
      totalWorkspaces,
      currentSubs,
      paidPaymentsAgg,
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
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      }),
      prisma.payment.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          workspace: { select: { name: true, slug: true } },
          plan: { select: { name: true, code: true } },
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
      const isPaidStatus = sub.status === "ACTIVE" || sub.status === "TRIAL" || sub.status === "PAST_DUE";
      if (isPaidStatus && sub.plan.tier !== "FREE") {
        activeSubscriptions += 1;
      }
      if (sub.status === "EXPIRED") {
        expiredSubscriptions += 1;
      }

      if (sub.plan.tier === "FREE" || sub.status === "EXPIRED") {
        freeUsers += 1;
      } else if (sub.plan.tier === "LIFETIME") {
        lifetimeUsers += 1;
        premiumUsers += 1;
      } else {
        premiumUsers += 1;
      }

      if (sub.status === "ACTIVE" && sub.plan.priceIdr > 0) {
        if (sub.plan.billingInterval === "MONTHLY") {
          mrrIdr += sub.plan.priceIdr;
        } else if (sub.plan.billingInterval === "YEARLY") {
          mrrIdr += Math.round(sub.plan.priceIdr / 12);
        }
      }
    }

    return NextResponse.json({
      metrics: {
        totalUsers,
        suspendedUsers,
        totalWorkspaces,
        activeSubscriptions,
        freeUsers,
        premiumUsers,
        lifetimeUsers,
        expiredSubscriptions,
        mrrIdr,
        totalRevenueIdr: paidPaymentsAgg._sum.finalAmountIdr ?? 0,
        totalTransactions,
      },
      recentRegistrations,
      recentPayments,
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat analitik platform." },
      { status: 500 }
    );
  }
}
