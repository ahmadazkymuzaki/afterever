import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  groupId: z.string().nullable().optional(),
  category: z
    .enum(["FAMILY", "FRIEND", "COLLEAGUE", "VIP", "NEIGHBOR", "OTHER"])
    .optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  whatsapp: z.string().trim().max(30).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  invitedCount: z.coerce.number().int().min(1).max(20).optional(),
  rsvpStatus: z
    .enum(["PENDING", "ATTENDING", "NOT_ATTENDING", "MAYBE"])
    .optional(),
  attendingCount: z.coerce.number().int().min(0).max(20).optional(),
  dietaryRequirements: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.guest.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Tamu tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tamu tidak valid." }, { status: 400 });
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

    const guest = await prisma.guest.update({
      where: { id: existing.id },
      data: {
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.groupId !== undefined ? { groupId: d.groupId || null } : {}),
        ...(d.category !== undefined ? { category: d.category } : {}),
        ...(d.phone !== undefined ? { phone: d.phone || null } : {}),
        ...(d.whatsapp !== undefined ? { whatsapp: d.whatsapp || null } : {}),
        ...(d.email !== undefined ? { email: d.email || null } : {}),
        ...(d.invitedCount !== undefined ? { invitedCount: d.invitedCount } : {}),
        ...(d.rsvpStatus !== undefined ? { rsvpStatus: d.rsvpStatus } : {}),
        ...(d.attendingCount !== undefined ? { attendingCount: d.attendingCount } : {}),
        ...(d.dietaryRequirements !== undefined
          ? { dietaryRequirements: d.dietaryRequirements || null }
          : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
      include: { group: true, guestInvitation: true },
    });

    return NextResponse.json({ guest });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memperbarui tamu." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const { id } = await context.params;
    const existing = await prisma.guest.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Tamu tidak ditemukan." }, { status: 404 });
    }

    await prisma.guest.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menghapus tamu." }, { status: 500 });
  }
}
