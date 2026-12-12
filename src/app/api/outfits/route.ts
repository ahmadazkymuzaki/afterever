import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeClientUrl } from "@/lib/url-safety";

const schema = z.object({
  personRole: z
    .enum(["BRIDE", "GROOM", "FAMILY", "BRIDESMAID", "GROOMSMAN"])
    .default("BRIDE"),
  wearerName: z.string().trim().max(120).nullable().optional(),
  attireStyle: z.enum(["TRADITIONAL", "MODERN"]).default("TRADITIONAL"),
  name: z.string().trim().min(1, "Nama busana wajib diisi.").max(150),
  size: z.string().trim().max(40).nullable().optional(),
  tailorName: z.string().trim().max(120).nullable().optional(),
  tailorPhone: z.string().trim().max(30).nullable().optional(),
  estimatedPrice: z.coerce.number().int().min(0).default(0),
  actualPrice: z.coerce.number().int().min(0).default(0),
  paymentStatus: z.enum(["UNPAID", "DP", "PAID"]).default("UNPAID"),
  deliveryStatus: z
    .enum(["DESIGNING", "FITTING", "READY", "DELIVERED"])
    .default("DESIGNING"),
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
    const outfits = await prisma.outfitItem.findMany({
      where: { workspaceId: workspace.id },
      include: { schedules: { orderBy: { scheduledAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ outfits });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat busana." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data busana tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const outfit = await prisma.outfitItem.create({
      data: {
        workspaceId: workspace.id,
        personRole: d.personRole,
        wearerName: d.wearerName || null,
        attireStyle: d.attireStyle,
        name: d.name,
        size: d.size || null,
        tailorName: d.tailorName || null,
        tailorPhone: d.tailorPhone || null,
        estimatedPrice: d.estimatedPrice,
        actualPrice: d.actualPrice,
        paymentStatus: d.paymentStatus,
        deliveryStatus: d.deliveryStatus,
        photoUrl: d.photoUrl || null,
        notes: d.notes || null,
      },
      include: { schedules: true },
    });

    return NextResponse.json({ outfit }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah busana." }, { status: 500 });
  }
}
