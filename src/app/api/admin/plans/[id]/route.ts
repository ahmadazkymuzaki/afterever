import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";

const entitlementInput = z.object({
  featureKey: z.string().trim().min(1),
  valueType: z.enum(["BOOLEAN", "LIMIT"]).default("BOOLEAN"),
  boolValue: z.boolean().default(false),
  intValue: z.number().int().nullable().optional(),
  label: z.string().trim().nullable().optional(),
});

const patchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  priceIdr: z.coerce.number().int().min(0).optional(),
  durationDays: z.coerce.number().int().min(1).nullable().optional(),
  trialDays: z.coerce.number().int().min(0).optional(),
  gracePeriodDays: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
  entitlements: z.array(entitlementInput).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data pembaruan paket tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      await tx.subscriptionPlan.update({
        where: { id },
        data: {
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.description !== undefined ? { description: d.description } : {}),
          ...(d.priceIdr !== undefined ? { priceIdr: d.priceIdr } : {}),
          ...(d.durationDays !== undefined ? { durationDays: d.durationDays } : {}),
          ...(d.trialDays !== undefined ? { trialDays: d.trialDays } : {}),
          ...(d.gracePeriodDays !== undefined ? { gracePeriodDays: d.gracePeriodDays } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.isPopular !== undefined ? { isPopular: d.isPopular } : {}),
          ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
        },
      });

      if (d.entitlements) {
        for (const ent of d.entitlements) {
          await tx.subscriptionEntitlement.upsert({
            where: {
              planId_featureKey: { planId: id, featureKey: ent.featureKey },
            },
            update: {
              valueType: ent.valueType,
              boolValue: ent.boolValue,
              intValue: ent.intValue ?? null,
              label: ent.label ?? null,
            },
            create: {
              planId: id,
              featureKey: ent.featureKey,
              valueType: ent.valueType,
              boolValue: ent.boolValue,
              intValue: ent.intValue ?? null,
              label: ent.label ?? null,
            },
          });
        }
      }

      return tx.subscriptionPlan.findUniqueOrThrow({
        where: { id },
        include: { entitlements: { orderBy: { featureKey: "asc" } } },
      });
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "UPDATE_PLAN",
      targetType: "PLAN",
      targetId: updated.id,
      summary: `Memperbarui paket "${updated.name}" (${updated.code}) — harga Rp ${updated.priceIdr}`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ plan: updated });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui paket." }, { status: 500 });
  }
}
