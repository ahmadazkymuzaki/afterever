import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeClientUrl } from "@/lib/url-safety";
import { logActivity } from "@/lib/workspace-defaults";

const schema = z.object({
  guestId: z.string().min(1),
  renderedMessage: z.string().min(1).max(4000),
  clickToChatUrl: z
    .string()
    .min(1)
    .max(5000)
    .refine(
      (v) =>
        isSafeClientUrl(v, {
          allowRelative: false,
          allowedHosts: ["wa.me", "api.whatsapp.com", "web.whatsapp.com"],
        }),
      { message: "URL WhatsApp Click-to-Chat tidak valid." }
    ),
  status: z.enum(["PREPARED", "SHARED_BY_USER"]).default("SHARED_BY_USER"),
});

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data distribusi tidak valid." }, { status: 400 });
    }

    const guest = await prisma.guest.findFirst({
      where: { id: parsed.data.guestId, workspaceId: workspace.id },
    });
    if (!guest) {
      return NextResponse.json({ error: "Tamu tidak ditemukan." }, { status: 404 });
    }

    const [log, updatedGuest] = await prisma.$transaction([
      prisma.invitationDistributionLog.create({
        data: {
          workspaceId: workspace.id,
          guestId: guest.id,
          channel: "WHATSAPP_CLICK_TO_CHAT",
          status: parsed.data.status,
          renderedMessage: parsed.data.renderedMessage,
          clickToChatUrl: parsed.data.clickToChatUrl,
        },
      }),
      prisma.guest.update({
        where: { id: guest.id },
        data: {
          invitationStatus:
            guest.invitationStatus === "OPENED"
              ? "OPENED"
              : parsed.data.status === "SHARED_BY_USER"
                ? "SHARED"
                : "PREPARED",
        },
      }),
    ]);

    await logActivity(
      workspace.id,
      user.id,
      "UPDATE",
      "WHATSAPP_DISTRIBUTION",
      guest.id,
      `Membagikan tautan undangan ke ${guest.name} via WhatsApp Click-to-Chat`
    );

    return NextResponse.json({ log, guest: updatedGuest }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal mencatat distribusi." }, { status: 500 });
  }
}
