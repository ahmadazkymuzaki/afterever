import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireUserApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNotification, logActivity } from "@/lib/workspace-defaults";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const user = await requireUserApi();
    const { token } = await context.params;

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token },
      include: { workspace: true },
    });

    if (!invitation) {
      return NextResponse.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
    }

    if (invitation.workspace.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Workspace pernikahan ini sedang ditangguhkan oleh administrator." },
        { status: 403 }
      );
    }

    if (invitation.status !== "PENDING") {
      return NextResponse.json(
        { error: "Undangan ini sudah digunakan atau dibatalkan." },
        { status: 400 }
      );
    }

    if (invitation.expiresAt.getTime() < Date.now()) {
      await prisma.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { status: "EXPIRED" },
      });
      return NextResponse.json(
        { error: "Undangan telah kedaluwarsa." },
        { status: 400 }
      );
    }

    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      return NextResponse.json(
        {
          error: `Undangan ini ditujukan untuk ${invitation.email}. Anda masuk sebagai ${user.email}.`,
        },
        { status: 403 }
      );
    }

    const claimed = await prisma.$transaction(async (tx) => {
      const updated = await tx.workspaceInvitation.updateMany({
        where: { id: invitation.id, status: "PENDING" },
        data: {
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
      });
      if (updated.count !== 1) {
        return false;
      }

      await tx.workspaceMember.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: user.id,
          },
        },
        update: {},
        create: {
          workspaceId: invitation.workspaceId,
          userId: user.id,
          role: "PARTNER",
        },
      });
      return true;
    });

    if (!claimed) {
      return NextResponse.json(
        { error: "Undangan ini sudah digunakan atau dibatalkan." },
        { status: 400 }
      );
    }

    await createNotification({
      workspaceId: invitation.workspaceId,
      type: "PARTNER_INVITE",
      title: "Pasangan Bergabung!",
      message: `${user.name} telah menerima undangan dan bergabung sebagai Partner.`,
      linkUrl: "/app/settings",
    });

    await logActivity(
      invitation.workspaceId,
      user.id,
      "INVITE",
      "WORKSPACE_MEMBER",
      user.id,
      `${user.name} bergabung ke workspace sebagai Partner`
    );

    return NextResponse.json({
      workspaceId: invitation.workspaceId,
      redirectTo: "/app/dashboard",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Invite Accept] Error:", err);
    return NextResponse.json({ error: "Gagal menerima undangan." }, { status: 500 });
  }
}
