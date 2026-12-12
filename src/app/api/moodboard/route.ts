import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeClientUrl } from "@/lib/url-safety";

const schema = z.object({
  category: z
    .enum([
      "DECORATION",
      "THEME",
      "COLOR_PALETTE",
      "OUTFIT",
      "MAKEUP",
      "VENUE",
      "FLOWERS",
    ])
    .default("DECORATION"),
  title: z.string().trim().min(1, "Judul inspirasi wajib diisi.").max(150),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
      message: "URL gambar tidak valid.",
    })
    .nullable()
    .optional(),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{3,8}$/, "Format warna hex tidak valid.")
    .nullable()
    .optional(),
  sourceUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => isSafeClientUrl(v, { allowRelative: false }), {
      message: "URL sumber tidak valid.",
    })
    .nullable()
    .optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const items = await prisma.moodboardItem.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat moodboard." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data moodboard tidak valid." }, { status: 400 });
    }

    const d = parsed.data;
    const item = await prisma.moodboardItem.create({
      data: {
        workspaceId: workspace.id,
        category: d.category,
        title: d.title,
        imageUrl: d.imageUrl || null,
        colorHex: d.colorHex || null,
        sourceUrl: d.sourceUrl || null,
        notes: d.notes || null,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah moodboard." }, { status: 500 });
  }
}
