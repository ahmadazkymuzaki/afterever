import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireGuestCapacity,
} from "@/lib/entitlements";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const guestSchema = z.object({
  name: z.string().trim().min(1, "Nama tamu wajib diisi.").max(150),
  groupId: z.string().nullable().optional(),
  category: z
    .enum(["FAMILY", "FRIEND", "COLLEAGUE", "VIP", "NEIGHBOR", "OTHER"])
    .default("FRIEND"),
  phone: z.string().trim().max(30).nullable().optional(),
  whatsapp: z.string().trim().max(30).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  invitedCount: z.coerce.number().int().min(1).max(20).default(1),
  rsvpStatus: z
    .enum(["PENDING", "ATTENDING", "NOT_ATTENDING", "MAYBE"])
    .default("PENDING"),
  attendingCount: z.coerce.number().int().min(0).max(20).default(0),
  dietaryRequirements: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const [guests, groups, invitation] = await Promise.all([
      prisma.guest.findMany({
        where: { workspaceId: workspace.id },
        include: {
          group: true,
          guestInvitation: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.guestGroup.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { name: "asc" },
      }),
      prisma.invitation.findUnique({
        where: { workspaceId: workspace.id },
        select: { slug: true, isPublished: true },
      }),
    ]);

    return NextResponse.json({ guests, groups, invitation });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat daftar tamu." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const entSummary = await requireGuestCapacity(workspace.id, 1);
    const body = await req.json();
    const parsed = guestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tamu tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.groupId) {
      const grp = await prisma.guestGroup.findFirst({
        where: { id: d.groupId, workspaceId: workspace.id },
      });
      if (!grp) {
        return NextResponse.json(
          { error: "Grup tamu tidak ditemukan." },
          { status: 404 }
        );
      }
    }

    const token = crypto.randomBytes(12).toString("hex");
    const qrPayload = `EA-${workspace.id.slice(0, 8)}-${token}`;

    const guest = await prisma.$transaction(async (tx) => {
      const maxGuests = entSummary.limits.maxGuests;
      if (maxGuests >= 0) {
        const currentCount = await tx.guest.count({
          where: { workspaceId: workspace.id },
        });
        if (currentCount + 1 > maxGuests) {
          throw new EntitlementError(
            `Batas maksimal ${maxGuests} tamu untuk paket ${entSummary.effectivePlan.name} telah tercapai.`,
            FEATURE_KEYS.MAX_GUESTS
          );
        }
      }

      const created = await tx.guest.create({
        data: {
          workspaceId: workspace.id,
          groupId: d.groupId || null,
          name: d.name,
          category: d.category,
          phone: d.phone || null,
          whatsapp: d.whatsapp || d.phone || null,
          email: d.email || null,
          invitedCount: d.invitedCount,
          rsvpStatus: d.rsvpStatus,
          attendingCount:
            d.rsvpStatus === "ATTENDING"
              ? d.attendingCount || d.invitedCount
              : d.attendingCount,
          dietaryRequirements: d.dietaryRequirements || null,
          notes: d.notes || null,
        },
      });

      await tx.guestInvitation.create({
        data: {
          workspaceId: workspace.id,
          guestId: created.id,
          token,
          qrPayload,
        },
      });

      await tx.invitationToken.create({
        data: {
          workspaceId: workspace.id,
          guestId: created.id,
          token,
        },
      });

      return tx.guest.findUniqueOrThrow({
        where: { id: created.id },
        include: { group: true, guestInvitation: true },
      });
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "GUEST",
      guest.id,
      `Menambahkan tamu "${guest.name}"`
    );

    return NextResponse.json({ guest }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menambah tamu." }, { status: 500 });
  }
}
