import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFileByUrl } from "@/lib/storage";
import { isSafeClientUrl } from "@/lib/url-safety";

const patchSchema = z.object({
  workflowType: z.enum(["KUA", "DUKCAPIL", "OTHER"]).optional(),
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  responsiblePerson: z.string().trim().max(120).nullable().optional(),
  deadline: z.string().nullable().optional(),
  status: z.enum(["PENDING", "IN_PROGRESS", "UPLOADED", "VERIFIED"]).optional(),
  fileUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL file tidak valid.",
    })
    .nullable()
    .optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.weddingDocument.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data dokumen tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const doc = await prisma.weddingDocument.update({
      where: { id: existing.id },
      data: {
        ...(d.workflowType !== undefined ? { workflowType: d.workflowType } : {}),
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.description !== undefined ? { description: d.description || null } : {}),
        ...(d.responsiblePerson !== undefined
          ? { responsiblePerson: d.responsiblePerson || null }
          : {}),
        ...(d.deadline !== undefined
          ? { deadline: d.deadline ? new Date(d.deadline) : null }
          : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.fileUrl !== undefined ? { fileUrl: d.fileUrl || null } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
    });

    if (
      d.fileUrl !== undefined &&
      existing.fileUrl &&
      existing.fileUrl !== (d.fileUrl || null)
    ) {
      await deleteStoredFileByUrl(workspace.id, existing.fileUrl);
    }

    return NextResponse.json({ document: doc });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui dokumen." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.weddingDocument.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
    }

    await prisma.weddingDocument.delete({ where: { id: existing.id } });
    await deleteStoredFileByUrl(workspace.id, existing.fileUrl);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus dokumen." }, { status: 500 });
  }
}
