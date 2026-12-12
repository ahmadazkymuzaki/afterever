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
import { isSafeClientUrl } from "@/lib/url-safety";
import { logActivity } from "@/lib/workspace-defaults";

const vendorSchema = z.object({
  name: z.string().trim().min(1, "Nama vendor wajib diisi.").max(150),
  category: z.string().trim().min(1).max(50).default("OTHER"),
  contactPerson: z.string().trim().max(100).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  whatsapp: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  website: z
    .string()
    .trim()
    .max(300)
    .refine((v) => isSafeClientUrl(v, { allowRelative: false }), {
      message: "URL website tidak valid.",
    })
    .nullable()
    .optional(),
  packageDescription: z.string().trim().max(2000).nullable().optional(),
  estimatedPrice: z.coerce.number().int().min(0).default(0),
  negotiatedPrice: z.coerce.number().int().min(0).default(0),
  bookingDate: z.string().nullable().optional(),
  bookingStatus: z
    .enum([
      "RESEARCHING",
      "CONTACTED",
      "SHORTLISTED",
      "BOOKED",
      "COMPLETED",
      "CANCELLED",
    ])
    .default("RESEARCHING"),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const vendors = await prisma.vendor.findMany({
      where: { workspaceId: workspace.id },
      include: {
        payments: { orderBy: { dueDate: "asc" } },
        contracts: { orderBy: { uploadedAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ vendors });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat vendor." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const body = await req.json();
    const parsed = vendorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data vendor tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const vendor = await prisma.vendor.create({
      data: {
        workspaceId: workspace.id,
        name: d.name,
        category: d.category,
        contactPerson: d.contactPerson || null,
        phone: d.phone || null,
        whatsapp: d.whatsapp || d.phone || null,
        address: d.address || null,
        website: d.website || null,
        packageDescription: d.packageDescription || null,
        estimatedPrice: d.estimatedPrice,
        negotiatedPrice: d.negotiatedPrice,
        bookingDate: d.bookingDate ? new Date(d.bookingDate) : null,
        bookingStatus: d.bookingStatus,
        notes: d.notes || null,
      },
      include: { payments: true, contracts: true },
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "VENDOR",
      vendor.id,
      `Menambahkan vendor "${vendor.name}"`
    );

    return NextResponse.json({ vendor }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah vendor." }, { status: 500 });
  }
}
