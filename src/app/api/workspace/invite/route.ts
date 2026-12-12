import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  AuthorizationError,
  generateSecureToken,
  requireWorkspaceApi,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPublicPlatformSettings } from "@/lib/settings/service";
import { createNotification, logActivity } from "@/lib/workspace-defaults";

const inviteSchema = z.object({
  email: z.string().trim().email("Format email pasangan tidak valid.").toLowerCase(),
});

export async function GET() {
  try {
    const { workspace, role } = await requireWorkspaceApi();
    const [members, invitations] = await Promise.all([
      prisma.workspaceMember.findMany({
        where: { workspaceId: workspace.id },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              profile: { select: { avatarUrl: true, phone: true } },
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      }),
      role === "OWNER"
        ? prisma.workspaceInvitation.findMany({
            where: { workspaceId: workspace.id },
            select: {
              id: true,
              email: true,
              role: true,
              status: true,
              expiresAt: true,
              createdAt: true,
              acceptedAt: true,
              invitedBy: { select: { id: true, name: true, email: true } },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({ members, invitations });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat daftar kolaborator." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace, role } = await requireWorkspaceApi();
    if (role !== "OWNER") {
      return NextResponse.json(
        { error: "Hanya Owner workspace yang dapat mengundang pasangan." },
        { status: 403 }
      );
    }

    const limit = checkRateLimit(`ws-invite:${workspace.id}`, 10, 60 * 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak undangan kolaborasi. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = inviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Email tidak valid." },
        { status: 400 }
      );
    }

    const email = parsed.data.email;
    if (email === user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "Anda sudah menjadi anggota workspace ini." },
        { status: 400 }
      );
    }

    const [existingMember, pendingCount] = await Promise.all([
      prisma.workspaceMember.findFirst({
        where: {
          workspaceId: workspace.id,
          user: { email },
        },
      }),
      prisma.workspaceInvitation.count({
        where: { workspaceId: workspace.id, status: "PENDING" },
      }),
    ]);
    if (existingMember) {
      return NextResponse.json(
        { error: "Pasangan dengan email tersebut sudah tergabung di workspace." },
        { status: 409 }
      );
    }
    if (pendingCount >= 5) {
      return NextResponse.json(
        { error: "Maksimal 5 undangan aktif secara bersamaan. Batalkan undangan lama terlebih dahulu." },
        { status: 400 }
      );
    }

    const token = generateSecureToken(20);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invitation = await prisma.workspaceInvitation.create({
      data: {
        workspaceId: workspace.id,
        email,
        role: "PARTNER",
        token,
        status: "PENDING",
        invitedById: user.id,
        expiresAt,
      },
    });

    const publicSettings = await getPublicPlatformSettings();
    const inviteUrl = `${publicSettings.appUrl}/invite/${token}`;

    await createNotification({
      workspaceId: workspace.id,
      type: "PARTNER_INVITE",
      title: "Undangan Pasangan Dikirim",
      message: `Tautan undangan kolaborasi telah dibuat untuk ${email}.`,
      linkUrl: "/app/settings",
    });

    await logActivity(
      workspace.id,
      user.id,
      "INVITE",
      "WORKSPACE_INVITATION",
      invitation.id,
      `Mengundang ${email} sebagai Partner workspace`
    );

    return NextResponse.json({ invitation, inviteUrl }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Invite POST] Error:", err);
    return NextResponse.json({ error: "Gagal membuat undangan." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { workspace, role } = await requireWorkspaceApi();
    if (role !== "OWNER") {
      return NextResponse.json(
        { error: "Hanya Owner yang dapat membatalkan undangan." },
        { status: 403 }
      );
    }
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID undangan wajib diisi." }, { status: 400 });
    }

    await prisma.workspaceInvitation.updateMany({
      where: { id, workspaceId: workspace.id, status: "PENDING" },
      data: { status: "REVOKED" },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membatalkan undangan." }, { status: 500 });
  }
}
