import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireFeature,
} from "@/lib/entitlements";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { prisma } from "@/lib/prisma";

const tableSchema = z.object({
  eventType: z.enum(["RECEPTION", "AKAD", "OTHER"]).default("RECEPTION"),
  name: z.string().trim().min(1, "Nama meja wajib diisi.").max(100),
  shape: z.enum(["ROUND", "RECTANGLE", "VIP"]).default("ROUND"),
  capacity: z.coerce.number().int().min(1).max(50).default(8),
  notes: z.string().trim().max(300).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [tables, guests] = await Promise.all([
      prisma.seatingTable.findMany({
        where: { workspaceId: workspace.id },
        include: {
          assignments: {
            include: {
              guest: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                  rsvpStatus: true,
                  invitedCount: true,
                  attendingCount: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.guest.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ tables, guests });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat denah duduk." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SEATING);
    const body = await req.json();
    const parsed = tableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data meja tidak valid." },
        { status: 400 }
      );
    }

    const table = await prisma.seatingTable.create({
      data: {
        workspaceId: workspace.id,
        eventType: parsed.data.eventType,
        name: parsed.data.name,
        shape: parsed.data.shape,
        capacity: parsed.data.capacity,
        notes: parsed.data.notes || null,
      },
      include: { assignments: { include: { guest: true } } },
    });

    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat meja." }, { status: 500 });
  }
}
