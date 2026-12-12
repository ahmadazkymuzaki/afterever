import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireFeature,
} from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { deleteStoredFileByUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const schema = z.object({
  title: z.string().trim().min(1, "Judul kontrak wajib diisi.").max(200),
  fileUrl: z
    .string()
    .trim()
    .min(1, "URL file kontrak wajib diisi.")
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL file kontrak tidak valid.",
    }),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const { id } = await context.params;

    const vendor = await prisma.vendor.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!vendor) {
      return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data kontrak tidak valid." }, { status: 400 });
    }

    const contract = await prisma.vendorContract.create({
      data: {
        workspaceId: workspace.id,
        vendorId: vendor.id,
        title: parsed.data.title,
        fileUrl: parsed.data.fileUrl,
        notes: parsed.data.notes || null,
      },
    });

    return NextResponse.json({ contract }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menyimpan kontrak." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_VENDORS);
    const { id } = await context.params;
    const contractId = req.nextUrl.searchParams.get("contractId");
    if (!contractId) {
      return NextResponse.json({ error: "contractId wajib diisi." }, { status: 400 });
    }

    const existing = await prisma.vendorContract.findFirst({
      where: {
        id: contractId,
        vendorId: id,
        workspaceId: workspace.id,
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Kontrak tidak ditemukan." }, { status: 404 });
    }

    await prisma.vendorContract.delete({ where: { id: existing.id } });
    await deleteStoredFileByUrl(workspace.id, existing.fileUrl);

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus kontrak." }, { status: 500 });
  }
}
