import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const schema = z.object({
  title: z.string().trim().min(1, "Judul catatan wajib diisi.").max(200),
  content: z.string().trim().min(1, "Isi catatan wajib diisi.").max(5000),
  category: z
    .enum(["DECISION", "FAMILY", "VENDOR", "IDEA", "GENERAL"])
    .default("IDEA"),
  isPinned: z.boolean().default(false),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const notes = await prisma.note.findMany({
      where: { workspaceId: workspace.id },
      include: { author: { select: { name: true } } },
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    });
    return NextResponse.json({ notes });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat catatan." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data catatan tidak valid." },
        { status: 400 }
      );
    }

    const note = await prisma.note.create({
      data: {
        workspaceId: workspace.id,
        authorId: user.id,
        title: parsed.data.title,
        content: parsed.data.content,
        category: parsed.data.category,
        isPinned: parsed.data.isPinned,
      },
      include: { author: { select: { name: true } } },
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "NOTE",
      note.id,
      `Membuat catatan "${note.title}"`
    );

    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menyimpan catatan." }, { status: 500 });
  }
}
