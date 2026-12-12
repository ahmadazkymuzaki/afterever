import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  segment: z
    .enum(["AKAD", "RECEPTION", "TRADITIONAL", "FAMILY", "PREPARATION"])
    .default("AKAD"),
  title: z.string().trim().min(1, "Nama sesi wajib diisi.").max(200),
  startTime: z.string().trim().min(4).max(10),
  endTime: z.string().trim().min(4).max(10),
  location: z.string().trim().max(150).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  responsiblePerson: z.string().trim().max(120).nullable().optional(),
  assignedPartner: z.string().trim().max(80).nullable().optional(),
  vendorContact: z.string().trim().max(120).nullable().optional(),
  status: z.enum(["PLANNED", "ONGOING", "DONE"]).default("PLANNED"),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const items = await prisma.rundownItem.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ startTime: "asc" }, { sortOrder: "asc" }],
    });
    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat rundown." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data rundown tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const count = await prisma.rundownItem.count({
      where: { workspaceId: workspace.id },
    });

    const item = await prisma.rundownItem.create({
      data: {
        workspaceId: workspace.id,
        segment: d.segment,
        title: d.title,
        startTime: d.startTime,
        endTime: d.endTime,
        location: d.location || null,
        description: d.description || null,
        responsiblePerson: d.responsiblePerson || null,
        assignedPartner: d.assignedPartner || null,
        vendorContact: d.vendorContact || null,
        status: d.status,
        sortOrder: count + 1,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah rundown." }, { status: 500 });
  }
}
