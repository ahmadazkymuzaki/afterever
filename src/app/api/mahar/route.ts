import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireFeature,
} from "@/lib/entitlements";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { prisma } from "@/lib/prisma";
import { syncModuleTransaction } from "@/lib/finance-sync";
import { isSafeClientUrl } from "@/lib/url-safety";
import { logActivity } from "@/lib/workspace-defaults";

const maharSchema = z.object({
  name: z.string().trim().min(1, "Nama item mahar wajib diisi.").max(200),
  category: z
    .enum(["CASH", "GOLD", "JEWELRY", "RELIGIOUS", "PRAYER", "CUSTOM"])
    .default("CUSTOM"),
  description: z.string().trim().max(1000).nullable().optional(),
  cashAmount: z.coerce.number().int().min(0).nullable().optional(),
  goldWeightGrams: z.coerce.number().min(0).nullable().optional(),
  estimatedPrice: z.coerce.number().int().min(0).default(0),
  actualPrice: z.coerce.number().int().min(0).default(0),
  purchaseDate: z.string().nullable().optional(),
  purchaseStatus: z.enum(["PLANNED", "PURCHASED"]).default("PLANNED"),
  preparationStatus: z
    .enum(["NOT_STARTED", "IN_PROGRESS", "READY"])
    .default("NOT_STARTED"),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL foto tidak valid.",
    })
    .nullable()
    .optional(),
  syncToBudget: z.boolean().default(false),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [dowry, items] = await Promise.all([
      prisma.dowry.findUnique({ where: { workspaceId: workspace.id } }),
      prisma.dowryItem.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return NextResponse.json({ dowry, items });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat data mahar." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_MAHAR);
    const body = await req.json();
    const parsed = maharSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data mahar tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const item = await prisma.$transaction(async (tx) => {
      const dowry = await tx.dowry.upsert({
        where: { workspaceId: workspace.id },
        update: {},
        create: { workspaceId: workspace.id },
      });

      const created = await tx.dowryItem.create({
        data: {
          workspaceId: workspace.id,
          dowryId: dowry.id,
          name: d.name,
          category: d.category,
          description: d.description || null,
          cashAmount: d.cashAmount ?? null,
          goldWeightGrams: d.goldWeightGrams ?? null,
          estimatedPrice: d.estimatedPrice,
          actualPrice: d.actualPrice,
          purchaseDate: d.purchaseDate ? new Date(d.purchaseDate) : null,
          purchaseStatus: d.purchaseStatus,
          preparationStatus: d.preparationStatus,
          photoUrl: d.photoUrl || null,
          syncToBudget: d.syncToBudget,
          notes: d.notes || null,
        },
      });

      const amountToSync = created.actualPrice > 0 ? created.actualPrice : created.estimatedPrice;
      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "MAHAR",
        sourceItemId: created.id,
        categorySlug: "mahar",
        title: `Mahar: ${created.name}`,
        amount: amountToSync,
        transactionDate: created.purchaseDate ?? new Date(),
        enabled: created.syncToBudget && created.purchaseStatus === "PURCHASED",
      });

      return created;
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "MAHAR",
      item.id,
      `Menambahkan item mahar "${item.name}"`
    );

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah mahar." }, { status: 500 });
  }
}
