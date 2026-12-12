import { NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [subscriptions, payments, invoices] = await Promise.all([
      prisma.subscription.findMany({
        where: { workspaceId: workspace.id },
        include: { plan: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.findMany({
        where: { workspaceId: workspace.id },
        include: {
          plan: { select: { name: true, code: true, tier: true } },
          coupon: { select: { code: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoice.findMany({
        where: { workspaceId: workspace.id },
        include: {
          payment: {
            select: { orderId: true, provider: true, paymentMethod: true, status: true },
          },
          subscription: {
            select: { plan: { select: { name: true, code: true } } },
          },
        },
        orderBy: { issuedAt: "desc" },
      }),
    ]);

    return NextResponse.json({ subscriptions, payments, invoices });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat riwayat billing." },
      { status: 500 }
    );
  }
}
