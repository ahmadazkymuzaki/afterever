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

const schema = z.object({
  name: z.string().trim().min(1, "Nama item seserahan wajib diisi.").max(200),
  categoryId: z.string().nullable().optional(),
  quantity: z.coerce.number().int().min(1).default(1),
  unit: z.string().trim().min(1).max(30).default("pcs"),
  estimatedPrice: z.coerce.number().int().min(0).default(0),
  actualPrice: z.coerce.number().int().min(0).default(0),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL foto tidak valid.",
    })
    .nullable()
    .optional(),
  purchaseStatus: z.enum(["PLANNED", "PURCHASED"]).default("PLANNED"),
  packagingStatus: z
    .enum(["UNPACKAGED", "IN_PACKAGING", "PACKAGED"])
    .default("UNPACKAGED"),
  syncToBudget: z.boolean().default(false),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [categories, items] = await Promise.all([
      prisma.hantaranCategory.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.hantaranItem.findMany({
        where: { workspaceId: workspace.id },
        include: { category: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return NextResponse.json({ categories, items });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat seserahan." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SESERAHAN);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data seserahan tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.categoryId) {
      const cat = await prisma.hantaranCategory.findFirst({
        where: { id: d.categoryId, workspaceId: workspace.id },
      });
      if (!cat) {
        return NextResponse.json(
          { error: "Kategori seserahan tidak ditemukan." },
          { status: 404 }
        );
      }
    }

    const item = await prisma.$transaction(async (tx) => {
      const hantaran = await tx.hantaran.upsert({
        where: { workspaceId: workspace.id },
        update: {},
        create: { workspaceId: workspace.id },
      });

      const created = await tx.hantaranItem.create({
        data: {
          workspaceId: workspace.id,
          hantaranId: hantaran.id,
          categoryId: d.categoryId || null,
          name: d.name,
          quantity: d.quantity,
          unit: d.unit,
          estimatedPrice: d.estimatedPrice,
          actualPrice: d.actualPrice,
          photoUrl: d.photoUrl || null,
          purchaseStatus: d.purchaseStatus,
          packagingStatus: d.packagingStatus,
          syncToBudget: d.syncToBudget,
          notes: d.notes || null,
        },
        include: { category: true },
      });

      const amountToSync = created.actualPrice > 0 ? created.actualPrice : created.estimatedPrice;
      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "SESERAHAN",
        sourceItemId: created.id,
        categorySlug: "seserahan",
        title: `Seserahan: ${created.name}`,
        amount: amountToSync,
        enabled: created.syncToBudget && created.purchaseStatus === "PURCHASED",
      });

      return created;
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "SESERAHAN",
      item.id,
      `Menambahkan item seserahan "${item.name}"`
    );

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah seserahan." }, { status: 500 });
  }
}
