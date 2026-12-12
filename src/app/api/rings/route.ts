import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeClientUrl } from "@/lib/url-safety";

const schema = z.object({
  ownerLabel: z.enum(["PARTNER_1", "PARTNER_2", "COUPLE"]).default("COUPLE"),
  material: z.string().trim().min(1, "Material cincin wajib diisi.").max(120),
  metalType: z.string().trim().min(1, "Jenis logam wajib diisi.").max(120),
  designName: z.string().trim().max(150).nullable().optional(),
  ringSize: z.string().trim().max(60).nullable().optional(),
  engravingText: z.string().trim().max(100).nullable().optional(),
  vendorName: z.string().trim().max(120).nullable().optional(),
  estimatedPrice: z.coerce.number().int().min(0).default(0),
  actualPrice: z.coerce.number().int().min(0).default(0),
  purchaseStatus: z.enum(["PLANNED", "ORDERED", "PAID"]).default("PLANNED"),
  deliveryStatus: z
    .enum(["NOT_ORDERED", "IN_PRODUCTION", "READY", "DELIVERED"])
    .default("NOT_ORDERED"),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL foto tidak valid.",
    })
    .nullable()
    .optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const rings = await prisma.weddingRing.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ rings });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat cincin nikah." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data cincin tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const ring = await prisma.weddingRing.create({
      data: {
        workspaceId: workspace.id,
        ownerLabel: d.ownerLabel,
        material: d.material,
        metalType: d.metalType,
        designName: d.designName || null,
        ringSize: d.ringSize || null,
        engravingText: d.engravingText || null,
        vendorName: d.vendorName || null,
        estimatedPrice: d.estimatedPrice,
        actualPrice: d.actualPrice,
        purchaseStatus: d.purchaseStatus,
        deliveryStatus: d.deliveryStatus,
        photoUrl: d.photoUrl || null,
        notes: d.notes || null,
      },
    });

    return NextResponse.json({ ring }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah cincin." }, { status: 500 });
  }
}
