import { NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireSuperAdminApi();
    const [subscriptions, plans] = await Promise.all([
      prisma.subscription.findMany({
        where: { isCurrent: true },
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
              slug: true,
              members: {
                where: { role: "OWNER" },
                include: { user: { select: { name: true, email: true } } },
              },
            },
          },
          plan: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 150,
      }),
      prisma.subscriptionPlan.findMany({
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({ subscriptions, plans });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat langganan." }, { status: 500 });
  }
}
