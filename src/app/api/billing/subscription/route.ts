import { NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { getWorkspaceEntitlements } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const { workspace, role } = await requireWorkspaceApi();
    const [entitlements, subscriptions] = await Promise.all([
      getWorkspaceEntitlements(workspace.id),
      prisma.subscription.findMany({
        where: { workspaceId: workspace.id },
        include: { plan: true },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    return NextResponse.json({
      role,
      entitlements,
      subscriptions,
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat informasi langganan." },
      { status: 500 }
    );
  }
}
