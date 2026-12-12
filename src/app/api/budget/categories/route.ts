import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter.").max(80),
  plannedAmount: z.coerce.number().int().min(0).max(100_000_000_000).default(0),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid." },
        { status: 400 }
      );
    }

    const baseSlug = slugify(parsed.data.name) || "kategori";
    const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 5)}`;
    const count = await prisma.budgetCategory.count({
      where: { workspaceId: workspace.id },
    });

    const category = await prisma.budgetCategory.create({
      data: {
        workspaceId: workspace.id,
        name: parsed.data.name,
        slug,
        plannedAmount: parsed.data.plannedAmount,
        sortOrder: count + 1,
        isDefault: false,
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat kategori anggaran." }, { status: 500 });
  }
}
