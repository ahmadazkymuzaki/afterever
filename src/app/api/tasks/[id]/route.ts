import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const patchTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  categoryId: z.string().nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  dueDate: z.string().nullable().optional(),
  assignedLabel: z.enum(["PARTNER_1", "PARTNER_2", "BOTH"]).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const { id } = await context.params;

    const existing = await prisma.task.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.categoryId) {
      const cat = await prisma.taskCategory.findFirst({
        where: { id: d.categoryId, workspaceId: workspace.id },
      });
      if (!cat) {
        return NextResponse.json(
          { error: "Kategori tugas tidak ditemukan." },
          { status: 404 }
        );
      }
    }

    let nextCompletedAt = existing.completedAt;
    if (d.status !== undefined) {
      nextCompletedAt = d.status === "DONE" ? existing.completedAt ?? new Date() : null;
    }

    const updated = await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...(d.title !== undefined ? { title: d.title } : {}),
        ...(d.description !== undefined ? { description: d.description || null } : {}),
        ...(d.categoryId !== undefined ? { categoryId: d.categoryId || null } : {}),
        ...(d.priority !== undefined ? { priority: d.priority } : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.dueDate !== undefined
          ? { dueDate: d.dueDate ? new Date(d.dueDate) : null }
          : {}),
        ...(d.assignedLabel !== undefined ? { assignedLabel: d.assignedLabel } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
        completedAt: nextCompletedAt,
      },
      include: { category: true },
    });

    await logActivity(
      workspace.id,
      user.id,
      "UPDATE",
      "TASK",
      updated.id,
      `Memperbarui tugas "${updated.title}" (${updated.status})`
    );

    return NextResponse.json({ task: updated });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui tugas." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const { id } = await context.params;

    const existing = await prisma.task.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
    }

    await prisma.task.delete({ where: { id: existing.id } });
    await logActivity(
      workspace.id,
      user.id,
      "DELETE",
      "TASK",
      existing.id,
      `Menghapus tugas "${existing.title}"`
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus tugas." }, { status: 500 });
  }
}
