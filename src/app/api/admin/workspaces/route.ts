import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdminApi();
    const q = req.nextUrl.searchParams.get("q")?.trim() || "";

    const workspaces = await prisma.weddingWorkspace.findMany({
      where: q
        ? {
            OR: [{ name: { contains: q } }, { slug: { contains: q } }],
          }
        : undefined,
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        subscriptions: {
          where: { isCurrent: true },
          include: { plan: { select: { code: true, name: true, tier: true } } },
        },
        _count: {
          select: { guests: true, vendors: true, tasks: true, storedFiles: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ workspaces });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat daftar workspace." }, { status: 500 });
  }
}
