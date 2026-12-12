import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Judul tugas wajib diisi.").max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  categoryId: z.string().nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).default("TODO"),
  dueDate: z.string().nullable().optional(),
  assignedLabel: z.enum(["PARTNER_1", "PARTNER_2", "BOTH"]).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [tasks, categories] = await Promise.all([
      prisma.task.findMany({
        where: { workspaceId: workspace.id },
        include: { category: true },
        orderBy: [{ status: "asc" }, { sortOrder: "asc" }, { dueDate: "asc" }],
      }),
      prisma.taskCategory.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({ tasks, categories });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat checklist." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = createTaskSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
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

    const task = await prisma.task.create({
      data: {
        workspaceId: workspace.id,
        title: d.title,
        description: d.description || null,
        categoryId: d.categoryId || null,
        priority: d.priority,
        status: d.status,
        dueDate: d.dueDate ? new Date(d.dueDate) : null,
        assignedLabel: d.assignedLabel || "BOTH",
        notes: d.notes || null,
        completedAt: d.status === "DONE" ? new Date() : null,
      },
      include: { category: true },
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "TASK",
      task.id,
      `Menambahkan tugas "${task.title}"`
    );

    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Tasks POST] Error:", err);
    return NextResponse.json({ error: "Gagal membuat tugas." }, { status: 500 });
  }
}
