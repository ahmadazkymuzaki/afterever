import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { safeJsonParse } from "@/lib/utils";
import type { TripayInstructionGroup } from "@/lib/payments/types";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const payment = await prisma.payment.findFirst({
      where: {
        workspaceId: workspace.id,
        OR: [{ id }, { orderId: id }],
      },
      include: {
        plan: { select: { code: true, name: true, tier: true } },
        invoice: true,
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: "Transaksi pembayaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const instructions = safeJsonParse<TripayInstructionGroup[]>(
      payment.instructionsJson,
      []
    );

    return NextResponse.json({ payment, instructions });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memeriksa status pembayaran." },
      { status: 500 }
    );
  }
}
