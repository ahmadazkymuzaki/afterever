import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  name: z.string().trim().min(2, "Nama grup minimal 2 karakter.").max(80),
  side: z.enum(["PARTNER_1", "PARTNER_2", "SHARED"]).default("SHARED"),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data grup tidak valid." }, { status: 400 });
    }

    const group = await prisma.guestGroup.upsert({
      where: {
        workspaceId_name: {
          workspaceId: workspace.id,
          name: parsed.data.name,
        },
      },
      update: { side: parsed.data.side },
      create: {
        workspaceId: workspace.id,
        name: parsed.data.name,
        side: parsed.data.side,
      },
    });

    return NextResponse.json({ group }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat grup tamu." }, { status: 500 });
  }
}
