import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  eventType: z
    .enum([
      "MILESTONE",
      "TASK_DEADLINE",
      "VENDOR_MEETING",
      "PAYMENT_DEADLINE",
      "FAMILY_MEETING",
      "FITTING",
      "REHEARSAL",
      "CUSTOM",
    ])
    .optional(),
  startAt: z.string().optional(),
  endAt: z.string().nullable().optional(),
  allDay: z.boolean().optional(),
  location: z.string().trim().max(200).nullable().optional(),
  assignedTo: z.enum(["PARTNER_1", "PARTNER_2", "BOTH"]).nullable().optional(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const { id } = await context.params;

    const existing = await prisma.weddingEvent.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Agenda tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data agenda tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.weddingEvent.update({
      where: { id: existing.id },
      data: {
        ...(d.title !== undefined ? { title: d.title } : {}),
        ...(d.description !== undefined ? { description: d.description || null } : {}),
        ...(d.eventType !== undefined ? { eventType: d.eventType } : {}),
        ...(d.startAt !== undefined ? { startAt: new Date(d.startAt) } : {}),
        ...(d.endAt !== undefined
          ? { endAt: d.endAt ? new Date(d.endAt) : null }
          : {}),
        ...(d.allDay !== undefined ? { allDay: d.allDay } : {}),
        ...(d.location !== undefined ? { location: d.location || null } : {}),
        ...(d.assignedTo !== undefined ? { assignedTo: d.assignedTo } : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
    });

    await logActivity(
      workspace.id,
      user.id,
      "UPDATE",
      "EVENT",
      updated.id,
      `Memperbarui agenda "${updated.title}"`
    );

    return NextResponse.json({ event: updated });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui agenda." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const { id } = await context.params;

    const existing = await prisma.weddingEvent.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Agenda tidak ditemukan." }, { status: 404 });
    }

    await prisma.weddingEvent.delete({ where: { id: existing.id } });
    await logActivity(
      workspace.id,
      user.id,
      "DELETE",
      "EVENT",
      existing.id,
      `Menghapus agenda "${existing.title}"`
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus agenda." }, { status: 500 });
  }
}
