import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";
import { getClientIp } from "@/lib/rate-limit";

const entitlementInput = z.object({
  featureKey: z.string().trim().min(1),
  valueType: z.enum(["BOOLEAN", "LIMIT"]).default("BOOLEAN"),
  boolValue: z.boolean().default(false),
  intValue: z.number().int().nullable().optional(),
  label: z.string().trim().nullable().optional(),
});

const createPlanSchema = z.object({
  code: z.string().trim().min(2).max(40).toUpperCase(),
  tier: z.enum(["FREE", "PREMIUM", "LIFETIME"]),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  priceIdr: z.coerce.number().int().min(0),
  billingInterval: z.enum(["FREE", "MONTHLY", "YEARLY", "LIFETIME"]),
  durationDays: z.coerce.number().int().min(1).nullable().optional(),
  trialDays: z.coerce.number().int().min(0).default(0),
  gracePeriodDays: z.coerce.number().int().min(0).default(7),
  isActive: z.boolean().default(true),
  isPopular: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(10),
  entitlements: z.array(entitlementInput).optional().default([]),
});

export async function GET() {
  try {
    await requireSuperAdminApi();
    await ensureDefaultPlansAndSettings();
    const plans = await prisma.subscriptionPlan.findMany({
      include: {
        entitlements: { orderBy: { featureKey: "asc" } },
        _count: { select: { subscriptions: true } },
      },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ plans });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat paket." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const body = await req.json();
    const parsed = createPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data paket tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const plan = await prisma.subscriptionPlan.create({
      data: {
        code: d.code,
        tier: d.tier,
        name: d.name,
        description: d.description || null,
        priceIdr: d.priceIdr,
        billingInterval: d.billingInterval,
        durationDays: d.durationDays ?? null,
        trialDays: d.trialDays,
        gracePeriodDays: d.gracePeriodDays,
        isActive: d.isActive,
        isPopular: d.isPopular,
        sortOrder: d.sortOrder,
        entitlements: {
          create: d.entitlements.map((e) => ({
            featureKey: e.featureKey,
            valueType: e.valueType,
            boolValue: e.boolValue,
            intValue: e.intValue ?? null,
            label: e.label ?? null,
          })),
        },
      },
      include: { entitlements: true },
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "CREATE_PLAN",
      targetType: "PLAN",
      targetId: plan.id,
      summary: `Membuat paket baru "${plan.name}" (${plan.code}) dengan harga Rp ${plan.priceIdr}`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ plan }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat paket." }, { status: 500 });
  }
}
