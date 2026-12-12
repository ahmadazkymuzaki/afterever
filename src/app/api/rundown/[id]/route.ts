import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  segment: z
    .enum(["AKAD", "RECEPTION", "TRADITIONAL", "FAMILY", "PREPARATION"])
    .optional(),
  title: z.string().trim().min(1).max(200).optional(),
  startTime: z.string().trim().min(4).max(10).optional(),
  endTime: z.string().trim().min(4).max(10).optional(),
  location: z.string().trim().max(150).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  responsiblePerson: z.string().trim().max(120).nullable().optional(),
  assignedPartner: z.string().trim().max(80).nullable().optional(),
  vendorContact: z.string().trim().max(120).nullable().optional(),
  status: z.enum(["PLANNED", "ONGOING", "DONE"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.rundownItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item rundown tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }

    const item = await prisma.rundownItem.update({
      where: { id: existing.id },
      data: parsed.data,
    });
    return NextResponse.json({ item });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui rundown." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.rundownItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item rundown tidak ditemukan." }, { status: 404 });
    }

    await prisma.rundownItem.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus rundown." }, { status: 500 });
  }
}
