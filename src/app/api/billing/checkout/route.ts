import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { createCheckoutPayment, PaymentError } from "@/lib/payments/service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const checkoutSchema = z.object({
  planCode: z.string().trim().min(1, "Kode paket wajib dipilih.").max(50),
  paymentMethod: z.string().trim().min(1, "Channel pembayaran TriPay wajib dipilih.").max(40),
  couponCode: z.string().trim().max(40).optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { user, workspace, role } = await requireWorkspaceApi();
    if (role !== "OWNER") {
      return NextResponse.json(
        { error: "Hanya Owner workspace yang dapat mengelola pembayaran langganan." },
        { status: 403 }
      );
    }

    const ip = getClientIp(req.headers);
    const userLimit = checkRateLimit(
      `billing-checkout:${workspace.id}:${user.id}`,
      10,
      15 * 60_000
    );
    const ipLimit = checkRateLimit(`billing-checkout-ip:${ip}`, 25, 15 * 60_000);
    if (!userLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(userLimit.retryAfterSeconds, ipLimit.retryAfterSeconds);
      return NextResponse.json(
        { error: "Terlalu banyak percobaan checkout. Silakan tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data checkout tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const idempotencyKey =
      d.idempotencyKey || `${workspace.id}:${d.planCode}:${crypto.randomUUID()}`;

    const result = await createCheckoutPayment({
      workspaceId: workspace.id,
      userId: user.id,
      customerName: user.name,
      customerEmail: user.email,
      customerPhone: user.profile?.phone ?? null,
      planCode: d.planCode,
      paymentChannelCode: d.paymentMethod,
      couponCode: d.couponCode,
      idempotencyKey,
    });

    return NextResponse.json(result, { status: result.reusedIdempotent ? 200 : 201 });
  } catch (err) {
    if (err instanceof PaymentError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Checkout TriPay] Error:", err);
    return NextResponse.json(
      { error: "Gagal membuat transaksi pembayaran TriPay." },
      { status: 500 }
    );
  }
}
