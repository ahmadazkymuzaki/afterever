import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  title: z.string().trim().min(1).max(150),
  scheduledAt: z.string().min(1),
  location: z.string().trim().max(200).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const outfit = await prisma.outfitItem.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!outfit) {
      return NextResponse.json({ error: "Busana tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Jadwal fitting tidak valid." }, { status: 400 });
    }

    const schedule = await prisma.outfitSchedule.create({
      data: {
        workspaceId: workspace.id,
        outfitId: outfit.id,
        title: parsed.data.title,
        scheduledAt: new Date(parsed.data.scheduledAt),
        location: parsed.data.location || null,
        notes: parsed.data.notes || null,
      },
    });

    return NextResponse.json({ schedule }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah jadwal fitting." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const scheduleId = req.nextUrl.searchParams.get("scheduleId");
    if (!scheduleId) {
      return NextResponse.json({ error: "scheduleId wajib diisi." }, { status: 400 });
    }

    await prisma.outfitSchedule.deleteMany({
      where: { id: scheduleId, outfitId: id, workspaceId: workspace.id },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus jadwal." }, { status: 500 });
  }
}
