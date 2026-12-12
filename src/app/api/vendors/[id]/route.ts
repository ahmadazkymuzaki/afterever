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
import { removeModuleTransaction } from "@/lib/finance-sync";
import { deleteStoredFilesByUrls } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  category: z.string().trim().min(1).max(50).optional(),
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
  estimatedPrice: z.coerce.number().int().min(0).optional(),
  negotiatedPrice: z.coerce.number().int().min(0).optional(),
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
    .optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const { id } = await context.params;
    const existing = await prisma.vendor.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data vendor tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const vendor = await prisma.vendor.update({
      where: { id: existing.id },
      data: {
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.category !== undefined ? { category: d.category } : {}),
        ...(d.contactPerson !== undefined ? { contactPerson: d.contactPerson || null } : {}),
        ...(d.phone !== undefined ? { phone: d.phone || null } : {}),
        ...(d.whatsapp !== undefined ? { whatsapp: d.whatsapp || null } : {}),
        ...(d.address !== undefined ? { address: d.address || null } : {}),
        ...(d.website !== undefined ? { website: d.website || null } : {}),
        ...(d.packageDescription !== undefined
          ? { packageDescription: d.packageDescription || null }
          : {}),
        ...(d.estimatedPrice !== undefined ? { estimatedPrice: d.estimatedPrice } : {}),
        ...(d.negotiatedPrice !== undefined ? { negotiatedPrice: d.negotiatedPrice } : {}),
        ...(d.bookingDate !== undefined
          ? { bookingDate: d.bookingDate ? new Date(d.bookingDate) : null }
          : {}),
        ...(d.bookingStatus !== undefined ? { bookingStatus: d.bookingStatus } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
      include: {
        payments: { orderBy: { dueDate: "asc" } },
        contracts: { orderBy: { uploadedAt: "desc" } },
      },
    });

    return NextResponse.json({ vendor });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui vendor." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const { id } = await context.params;
    const existing = await prisma.vendor.findFirst({
      where: { id, workspaceId: workspace.id },
      include: {
        payments: { select: { id: true } },
        contracts: { select: { fileUrl: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      for (const p of existing.payments) {
        await removeModuleTransaction(tx, workspace.id, "VENDOR", p.id);
      }
      await tx.vendor.delete({ where: { id: existing.id } });
    });
    await deleteStoredFilesByUrls(
      workspace.id,
      existing.contracts.map((c) => c.fileUrl)
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus vendor." }, { status: 500 });
  }
}
