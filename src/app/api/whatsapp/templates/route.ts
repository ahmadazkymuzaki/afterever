import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  tone: z.enum(["FORMAL", "CASUAL", "CUSTOM"]).default("CUSTOM"),
  body: z.string().trim().min(5).max(3000),
});

export async function GET() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const templates = await prisma.invitationMessageTemplate.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ templates });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat template pesan." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Template tidak valid." },
        { status: 400 }
      );
    }

    const template = await prisma.invitationMessageTemplate.create({
      data: {
        workspaceId: workspace.id,
        name: parsed.data.name,
        tone: parsed.data.tone,
        body: parsed.data.body,
      },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat template." }, { status: 500 });
  }
}
