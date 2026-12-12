import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";

const createCouponSchema = z.object({
  code: z.string().trim().min(3).max(40).toUpperCase(),
  description: z.string().trim().max(300).optional(),
  discountType: z.enum(["PERCENT", "FIXED"]).default("PERCENT"),
  discountValue: z.coerce.number().int().min(1),
  maxDiscountIdr: z.coerce.number().int().min(0).nullable().optional(),
  minPurchaseIdr: z.coerce.number().int().min(0).default(0),
  maxRedemptions: z.coerce.number().int().min(1).nullable().optional(),
  applicablePlanCode: z.string().trim().max(40).nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireSuperAdminApi();
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ coupons });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat daftar kupon." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const body = await req.json();
    const parsed = createCouponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data kupon tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.discountType === "PERCENT" && d.discountValue > 100) {
      return NextResponse.json(
        { error: "Diskon persen maksimal 100%." },
        { status: 400 }
      );
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: d.code,
        description: d.description || null,
        discountType: d.discountType,
        discountValue: d.discountValue,
        maxDiscountIdr: d.maxDiscountIdr ?? null,
        minPurchaseIdr: d.minPurchaseIdr,
        maxRedemptions: d.maxRedemptions ?? null,
        applicablePlanCode: d.applicablePlanCode || null,
        expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
        isActive: d.isActive,
      },
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "CREATE_COUPON",
      targetType: "COUPON",
      targetId: coupon.id,
      summary: `Membuat kupon promo ${coupon.code} (${coupon.discountType} ${coupon.discountValue})`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ coupon }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat kupon." }, { status: 500 });
  }
}
