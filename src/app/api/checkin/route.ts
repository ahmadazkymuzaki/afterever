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
import { logActivity } from "@/lib/workspace-defaults";

const schema = z.object({
  qrPayload: z.string().trim().optional(),
  token: z.string().trim().optional(),
  guestId: z.string().trim().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_QR_CHECKIN);
    const guests = await prisma.guest.findMany({
      where: { workspaceId: workspace.id },
      include: { group: true, guestInvitation: true },
      orderBy: [{ checkedInAt: "desc" }, { name: "asc" }],
    });
    return NextResponse.json({ guests });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat data check-in." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_QR_CHECKIN);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Payload QR tidak valid." }, { status: 400 });
    }

    const { qrPayload, token, guestId } = parsed.data;
    let guest = null;

    if (guestId) {
      guest = await prisma.guest.findFirst({
        where: { id: guestId, workspaceId: workspace.id },
        include: { group: true },
      });
    } else if (qrPayload || token) {
      const code = (qrPayload || token || "").trim();
      const guestInv = await prisma.guestInvitation.findFirst({
        where: {
          workspaceId: workspace.id,
          OR: [{ qrPayload: code }, { token: code }],
        },
        include: {
          guest: { include: { group: true } },
        },
      });
      guest = guestInv?.guest ?? null;
    }

    if (!guest) {
      return NextResponse.json(
        { error: "Kode QR atau token tamu tidak valid untuk acara ini." },
        { status: 404 }
      );
    }

    const now = new Date();
    const claimed = await prisma.guest.updateMany({
      where: {
        id: guest.id,
        workspaceId: workspace.id,
        checkedIn: false,
      },
      data: {
        checkedIn: true,
        checkedInAt: now,
        rsvpStatus: guest.rsvpStatus === "PENDING" ? "ATTENDING" : guest.rsvpStatus,
        attendingCount:
          guest.attendingCount > 0 ? guest.attendingCount : guest.invitedCount,
      },
    });

    if (claimed.count !== 1) {
      return NextResponse.json(
        {
          error: `Tamu "${guest.name}" sudah melakukan check-in sebelumnya.`,
          duplicate: true,
          guest,
        },
        { status: 409 }
      );
    }

    const updated = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      include: { group: true },
    });

    await logActivity(
      workspace.id,
      user.id,
      "CHECK_IN",
      "GUEST",
      updated.id,
      `Check-in tamu "${updated.name}"`
    );

    return NextResponse.json({ guest: updated });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memproses check-in." }, { status: 500 });
  }
}
