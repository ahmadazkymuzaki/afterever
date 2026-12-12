import { startOfMonth, subMonths, format } from "date-fns";
import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdminApi();
    const status = req.nextUrl.searchParams.get("status")?.trim() || "";

    const [allPayments, payments, webhookEvents] = await Promise.all([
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
        where: status ? { status } : undefined,
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
              slug: true,
              subscriptions: {
                include: { plan: { select: { name: true, code: true } } },
                orderBy: { createdAt: "desc" },
                take: 5,
              },
            },
          },
          user: { select: { name: true, email: true } },
          plan: { select: { code: true, name: true } },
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
    ]);

    const monthStart = startOfMonth(new Date());
    let paidCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let expiredCount = 0;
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
      } else if (p.status === "EXPIRED") {
        expiredCount += 1;
      } else {
        failedCount += 1;
      }

      const key = p.paymentMethod;
      const prev = channelMap.get(key) ?? {
        channelCode: key,
        channelName: p.paymentChannelName || key,
        totalCount: 0,
        paidCount: 0,
        revenueIdr: 0,
      };
      prev.totalCount += 1;
      if (p.status === "PAID") {
        prev.paidCount += 1;
        prev.revenueIdr += p.finalAmountIdr;
      }
      channelMap.set(key, prev);
    }

    const monthlyBuckets: Array<{ month: string; revenueIdr: number; count: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const mStart = startOfMonth(subMonths(new Date(), i));
      const mEnd = startOfMonth(subMonths(new Date(), i - 1));
      const paidInMonth = allPayments.filter(
        (p) =>
          p.status === "PAID" &&
          (p.paidAt ?? p.createdAt) >= mStart &&
          (p.paidAt ?? p.createdAt) < mEnd
      );
      monthlyBuckets.push({
        month: format(mStart, "MMM yyyy"),
        revenueIdr: paidInMonth.reduce((sum, p) => sum + p.finalAmountIdr, 0),
        count: paidInMonth.length,
      });
    }

    return NextResponse.json({
      summary: {
        totalPayments: allPayments.length,
        paidCount,
        pendingCount,
        failedCount,
        expiredCount,
        totalRevenueIdr,
        monthlyRevenueIdr,
      },
      channelBreakdown: Array.from(channelMap.values()).sort(
        (a, b) => b.revenueIdr - a.revenueIdr
      ),
      monthlyRevenue: monthlyBuckets,
      payments,
      webhookEvents,
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat daftar pembayaran." },
      { status: 500 }
    );
  }
}
