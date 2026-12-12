import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { PaymentError, syncTripayPaymentStatus } from "@/lib/payments/service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, workspace, role } = await requireWorkspaceApi();
    if (role !== "OWNER") {
      return NextResponse.json(
        { error: "Hanya Owner workspace yang dapat menyinkronkan status pembayaran." },
        { status: 403 }
      );
    }

    const ip = getClientIp(req.headers);
    const userLimit = checkRateLimit(`billing-sync:${workspace.id}:${user.id}`, 10, 60_000);
    const ipLimit = checkRateLimit(`billing-sync-ip:${ip}`, 25, 60_000);
    if (!userLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(userLimit.retryAfterSeconds, ipLimit.retryAfterSeconds);
      return NextResponse.json(
        { error: "Terlalu banyak permintaan sinkronisasi status. Tunggu sebentar." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const { id } = await context.params;

    const result = await syncTripayPaymentStatus({
      paymentId: id,
      workspaceId: workspace.id,
    });

    return NextResponse.json({
      payment: result.payment,
      instructions: result.instructions ?? [],
      synced: result.synced,
    });
  } catch (err) {
    if (err instanceof PaymentError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal menyinkronkan status transaksi TriPay." },
      { status: 500 }
    );
  }
}
