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

const schema = z.object({
  tableId: z.string().min(1),
  guestId: z.string().min(1),
  seatCount: z.coerce.number().int().min(1).max(20).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SEATING);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data penempatan tidak valid." }, { status: 400 });
    }

    const { tableId, guestId, seatCount } = parsed.data;

    const assignment = await prisma.$transaction(async (tx) => {
      const [table, guest] = await Promise.all([
        tx.seatingTable.findFirst({
          where: { id: tableId, workspaceId: workspace.id },
          include: { assignments: true },
        }),
        tx.guest.findFirst({
          where: { id: guestId, workspaceId: workspace.id },
        }),
      ]);

      if (!table || !guest) {
        return { error: "Meja atau tamu tidak ditemukan.", status: 404 as const };
      }

      const seats =
        seatCount ??
        (guest.rsvpStatus === "ATTENDING" && guest.attendingCount > 0
          ? guest.attendingCount
          : guest.invitedCount);

      // Check if guest is already assigned on this eventType layout
      const existingOnLayout = await tx.seatingAssignment.findFirst({
        where: {
          workspaceId: workspace.id,
          guestId: guest.id,
          table: { eventType: table.eventType },
        },
      });
      if (existingOnLayout) {
        return {
          error: "Tamu ini sudah ditempatkan di meja lain pada layout ini.",
          status: 409 as const,
        };
      }

      const usedSeats = table.assignments.reduce((s, a) => s + a.seatCount, 0);
      if (usedSeats + seats > table.capacity) {
        return {
          error: `Kapasitas meja "${table.name}" penuh (tersisa ${Math.max(0, table.capacity - usedSeats)} kursi, butuh ${seats} kursi).`,
          status: 400 as const,
        };
      }

      const created = await tx.seatingAssignment.create({
        data: {
          workspaceId: workspace.id,
          tableId: table.id,
          guestId: guest.id,
          seatCount: seats,
        },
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
      });

      return { assignment: created, status: 201 as const };
    });

    if ("error" in assignment) {
      return NextResponse.json(
        { error: assignment.error },
        { status: assignment.status }
      );
    }

    return NextResponse.json({ assignment: assignment.assignment }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menempatkan tamu." }, { status: 500 });
  }
}
