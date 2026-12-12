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

const patchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  shape: z.enum(["ROUND", "RECTANGLE", "VIP"]).optional(),
  capacity: z.coerce.number().int().min(1).max(50).optional(),
  posX: z.coerce.number().int().optional(),
  posY: z.coerce.number().int().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SEATING);
    const { id } = await context.params;
    const existing = await prisma.seatingTable.findFirst({
      where: { id, workspaceId: workspace.id },
      include: { assignments: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Meja tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data meja tidak valid." }, { status: 400 });
    }

    if (parsed.data.capacity !== undefined) {
      const usedSeats = existing.assignments.reduce((s, a) => s + a.seatCount, 0);
      if (parsed.data.capacity < usedSeats) {
        return NextResponse.json(
          {
            error: `Kapasitas meja tidak boleh lebih kecil dari kursi terisi (${usedSeats} kursi).`,
          },
          { status: 400 }
        );
      }
    }

    const table = await prisma.seatingTable.update({
      where: { id: existing.id },
      data: parsed.data,
      include: {
        assignments: {
          include: { guest: true },
        },
      },
    });

    return NextResponse.json({ table });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui meja." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SEATING);
    const { id } = await context.params;
    const existing = await prisma.seatingTable.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Meja tidak ditemukan." }, { status: 404 });
    }

    await prisma.seatingTable.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus meja." }, { status: 500 });
  }
}
