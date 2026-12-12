import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  thankYouTemplate: z.string().trim().max(2000).optional(),
  isArchived: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    }

    const profile = await prisma.weddingProfile.update({
      where: { workspaceId: workspace.id },
      data: {
        ...(parsed.data.thankYouTemplate !== undefined
          ? { thankYouTemplate: parsed.data.thankYouTemplate }
          : {}),
        ...(parsed.data.isArchived !== undefined
          ? { isArchived: parsed.data.isArchived }
          : {}),
      },
    });

    return NextResponse.json({ profile });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal menyimpan arsip." }, { status: 500 });
  }
}
