import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireFeature,
} from "@/lib/entitlements";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter.").max(80),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_SESERAHAN);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Nama kategori tidak valid." }, { status: 400 });
    }

    const hantaran = await prisma.hantaran.upsert({
      where: { workspaceId: workspace.id },
      update: {},
      create: { workspaceId: workspace.id },
    });

    const baseSlug = slugify(parsed.data.name) || "seserahan";
    const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 5)}`;
    const count = await prisma.hantaranCategory.count({
      where: { workspaceId: workspace.id },
    });

    const category = await prisma.hantaranCategory.create({
      data: {
        workspaceId: workspace.id,
        hantaranId: hantaran.id,
        name: parsed.data.name,
        slug,
        sortOrder: count + 1,
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membuat kategori seserahan." }, { status: 500 });
  }
}
