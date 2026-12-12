import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const rsvpSchema = z.object({
  guestToken: z.string().trim().optional(),
  guestName: z.string().trim().min(2, "Nama lengkap wajib diisi.").max(150),
  phone: z.string().trim().max(30).optional(),
  status: z.enum(["ATTENDING", "NOT_ATTENDING", "MAYBE"]),
  attendingCount: z.coerce.number().int().min(1).max(15).default(1),
  message: z.string().trim().max(1000).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`rsvp:${ip}`, 20, 15 * 60 * 1000);
    const slugLimit = checkRateLimit(`rsvp:${slug}:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed || !slugLimit.allowed) {
      const retryAfter = Math.max(limit.retryAfterSeconds, slugLimit.retryAfterSeconds);
      return NextResponse.json(
        { error: "Terlalu banyak pengiriman RSVP. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const invitation = await prisma.invitation.findUnique({
      where: { slug },
      select: {
        id: true,
        workspaceId: true,
        isPublished: true,
        workspace: { select: { status: true } },
      },
    });

    if (
      !invitation ||
      !invitation.isPublished ||
      invitation.workspace.status === "SUSPENDED"
    ) {
      return NextResponse.json(
        { error: "Undangan tidak tersedia atau belum dipublikasikan." },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = rsvpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data RSVP tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let matchedGuestId: string | null = null;

    if (d.guestToken) {
      const guestInv = await prisma.guestInvitation.findFirst({
        where: {
          token: d.guestToken,
          workspaceId: invitation.workspaceId,
        },
        select: { guestId: true },
      });
      if (!guestInv) {
        return NextResponse.json(
          { error: "Token undangan tamu tidak valid untuk undangan ini." },
          { status: 403 }
        );
      }
      matchedGuestId = guestInv.guestId;
    }

    const result = await prisma.$transaction(async (tx) => {
      const rsvp = await tx.rsvpResponse.create({
        data: {
          workspaceId: invitation.workspaceId,
          invitationId: invitation.id,
          guestId: matchedGuestId,
          guestName: d.guestName,
          phone: d.phone || null,
          status: d.status,
          attendingCount: d.status === "ATTENDING" ? d.attendingCount : 0,
          message: d.message || null,
        },
      });

      if (matchedGuestId) {
        await tx.guest.update({
          where: { id: matchedGuestId },
          data: {
            rsvpStatus: d.status,
            attendingCount: d.status === "ATTENDING" ? d.attendingCount : 0,
          },
        });
      }

      await tx.notification.create({
        data: {
          workspaceId: invitation.workspaceId,
          type: "RSVP",
          title: "Konfirmasi RSVP Baru",
          message: `${d.guestName} memilih ${
            d.status === "ATTENDING"
              ? `Hadir (${d.attendingCount} orang)`
              : d.status === "NOT_ATTENDING"
                ? "Tidak Hadir"
                : "Mungkin Hadir"
          }.`,
          linkUrl: "/app/guests",
        },
      });

      return rsvp;
    });

    return NextResponse.json({ rsvp: result }, { status: 201 });
  } catch (err) {
    console.error("[Public RSVP] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengirim konfirmasi RSVP." },
      { status: 500 }
    );
  }
}
