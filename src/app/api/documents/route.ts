import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeClientUrl } from "@/lib/url-safety";

const docSchema = z.object({
  workflowType: z.enum(["KUA", "DUKCAPIL", "OTHER"]).default("KUA"),
  name: z.string().trim().min(1, "Nama dokumen wajib diisi.").max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  responsiblePerson: z.string().trim().max(120).nullable().optional(),
  deadline: z.string().nullable().optional(),
  status: z
    .enum(["PENDING", "IN_PROGRESS", "UPLOADED", "VERIFIED"])
    .default("PENDING"),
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

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const documents = await prisma.weddingDocument.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ documents });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat dokumen." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = docSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data dokumen tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const count = await prisma.weddingDocument.count({
      where: { workspaceId: workspace.id },
    });

    const doc = await prisma.weddingDocument.create({
      data: {
        workspaceId: workspace.id,
        workflowType: d.workflowType,
        name: d.name,
        description: d.description || null,
        responsiblePerson: d.responsiblePerson || null,
        deadline: d.deadline ? new Date(d.deadline) : null,
        status: d.fileUrl && d.status === "PENDING" ? "UPLOADED" : d.status,
        fileUrl: d.fileUrl || null,
        notes: d.notes || null,
        sortOrder: count + 1,
      },
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah dokumen." }, { status: 500 });
  }
}
