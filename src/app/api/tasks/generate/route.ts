import { NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateRecommendedTasks,
  logActivity,
} from "@/lib/workspace-defaults";

export async function POST() {
  try {
    const { user, workspace, weddingProfile } = await requireWorkspaceApi();

    const [categories, existingTasks] = await Promise.all([
      prisma.taskCategory.findMany({ where: { workspaceId: workspace.id } }),
      prisma.task.findMany({
        where: { workspaceId: workspace.id },
        select: { title: true },
      }),
    ]);

    const catMap = new Map(categories.map((c) => [c.slug, c.id]));
    const existingTitles = new Set(
      existingTasks.map((t) => t.title.trim().toLowerCase())
    );

    const recommended = generateRecommendedTasks(
      weddingProfile?.weddingDate ?? null
    );
    const toCreate = recommended.filter(
      (r) => !existingTitles.has(r.title.trim().toLowerCase())
    );

    const created = [];
    for (let i = 0; i < toCreate.length; i++) {
      const r = toCreate[i]!;
      const task = await prisma.task.create({
        data: {
          workspaceId: workspace.id,
          categoryId: catMap.get(r.categorySlug) ?? null,
          title: r.title,
          priority: r.priority,
          status: "TODO",
          dueDate: r.dueDate,
          assignedLabel: r.assignedLabel,
          sortOrder: existingTasks.length + i,
        },
        include: { category: true },
      });
      created.push(task);
    }

    if (created.length > 0) {
      await logActivity(
        workspace.id,
        user.id,
        "CREATE",
        "TASK",
        null,
        `Menambahkan ${created.length} tugas rekomendasi otomatis`
      );
    }

    return NextResponse.json({ createdCount: created.length, tasks: created });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal membuat tugas rekomendasi." },
      { status: 500 }
    );
  }
}
