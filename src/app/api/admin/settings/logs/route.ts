import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdminApi();
    const channelParam = req.nextUrl.searchParams.get("channel")?.toUpperCase();
    const limitParam = Number(req.nextUrl.searchParams.get("limit") || "30");
    const limit = Math.min(Math.max(Number.isFinite(limitParam) ? limitParam : 30, 1), 100);

    const where =
      channelParam && ["EMAIL", "WHATSAPP", "TRIPAY"].includes(channelParam)
        ? { channel: channelParam }
        : {};

    const logs = await prisma.messageDeliveryLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json({
      logs: logs.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat riwayat pengiriman." },
      { status: 500 }
    );
  }
}
