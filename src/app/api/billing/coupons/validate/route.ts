import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PaymentError, validateCouponForCheckout } from "@/lib/payments/service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const schema = z.object({
  code: z.string().trim().min(1, "Kode kupon wajib diisi.").max(40),
  planCode: z.string().trim().min(1).max(50),
});

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const ip = getClientIp(req.headers);
    const userLimit = checkRateLimit(
      `billing-coupon:${workspace.id}:${user.id}`,
      15,
      15 * 60_000
    );
    const ipLimit = checkRateLimit(`billing-coupon-ip:${ip}`, 30, 15 * 60_000);
    if (!userLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(userLimit.retryAfterSeconds, ipLimit.retryAfterSeconds);
      return NextResponse.json(
        { error: "Terlalu banyak percobaan validasi kupon. Tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Kode kupon tidak valid." },
        { status: 400 }
      );
    }

    const plan = await prisma.subscriptionPlan.findUnique({
      where: { code: parsed.data.planCode },
    });
    if (!plan || !plan.isActive) {
      return NextResponse.json(
        { error: "Paket tidak ditemukan." },
        { status: 404 }
      );
    }

    const result = await validateCouponForCheckout({
      code: parsed.data.code,
      workspaceId: workspace.id,
      planCode: plan.code,
      planPriceIdr: plan.priceIdr,
    });

    return NextResponse.json({
      valid: true,
      code: result.coupon.code,
      description: result.coupon.description,
      discountIdr: result.discountIdr,
      finalAmountIdr: result.finalAmountIdr,
    });
  } catch (err) {
    if (err instanceof PaymentError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memvalidasi kupon." },
      { status: 500 }
    );
  }
}
