import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const eventSchema = z.object({
  title: z.string().trim().min(1, "Judul agenda wajib diisi.").max(200),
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
    .default("CUSTOM"),
  startAt: z.string().min(1, "Tanggal mulai wajib diisi."),
  endAt: z.string().nullable().optional(),
  allDay: z.boolean().default(false),
  location: z.string().trim().max(200).nullable().optional(),
  assignedTo: z.enum(["PARTNER_1", "PARTNER_2", "BOTH"]).nullable().optional(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]).default("SCHEDULED"),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const events = await prisma.weddingEvent.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { startAt: "asc" },
    });
    return NextResponse.json({ events });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat agenda." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = eventSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data agenda tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const event = await prisma.weddingEvent.create({
      data: {
        workspaceId: workspace.id,
        title: d.title,
        description: d.description || null,
        eventType: d.eventType,
        startAt: new Date(d.startAt),
        endAt: d.endAt ? new Date(d.endAt) : null,
        allDay: d.allDay,
        location: d.location || null,
        assignedTo: d.assignedTo || "BOTH",
        status: d.status,
        notes: d.notes || null,
      },
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "EVENT",
      event.id,
      `Menambahkan agenda "${event.title}"`
    );

    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat agenda." }, { status: 500 });
  }
}
