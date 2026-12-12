import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { subMonths } from "date-fns";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDefaultDocumentsForType } from "@/lib/workspace-defaults";

const schema = z.object({
  workflowType: z.enum(["KUA", "DUKCAPIL"]),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace, weddingProfile } = await requireWorkspaceApi();
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Workflow tidak valid." }, { status: 400 });
    }

    const existing = await prisma.weddingDocument.findMany({
      where: { workspaceId: workspace.id },
      select: { name: true },
    });
    const existingNames = new Set(existing.map((e) => e.name.toLowerCase()));

    const templates = getDefaultDocumentsForType(parsed.data.workflowType);
    const created = [];

    for (let i = 0; i < templates.length; i++) {
      const tpl = templates[i]!;
      if (existingNames.has(tpl.name.toLowerCase())) continue;
      const doc = await prisma.weddingDocument.create({
        data: {
          workspaceId: workspace.id,
          workflowType: tpl.workflowType,
          name: tpl.name,
          description: tpl.description,
          responsiblePerson: tpl.responsiblePerson,
          deadline: weddingProfile?.weddingDate
            ? subMonths(weddingProfile.weddingDate, 1)
            : null,
          sortOrder: existing.length + i,
        },
      });
      created.push(doc);
    }

    return NextResponse.json({ createdCount: created.length, documents: created });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat template dokumen." }, { status: 500 });
  }
}
