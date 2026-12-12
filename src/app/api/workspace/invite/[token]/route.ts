import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(`ws-invite-lookup:${ip}`, 30, 15 * 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const { token } = await context.params;
    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token },
      include: {
        workspace: {
          select: { id: true, name: true, status: true },
        },
        invitedBy: {
          select: { name: true },
        },
      },
    });

    if (
      !invitation ||
      invitation.status !== "PENDING" ||
      invitation.expiresAt.getTime() < Date.now() ||
      invitation.workspace.status === "SUSPENDED"
    ) {
      return NextResponse.json(
        { error: "Undangan tidak valid, sudah digunakan, atau telah kedaluwarsa." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      invitation: {
        id: invitation.id,
        email: invitation.email,
        status: invitation.status,
        expiresAt: invitation.expiresAt,
        workspaceName: invitation.workspace.name,
        invitedByName: invitation.invitedBy.name,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memeriksa undangan." },
      { status: 500 }
    );
  }
}
