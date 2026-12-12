import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdminApi();
    const q = req.nextUrl.searchParams.get("q")?.trim() || "";
    const status = req.nextUrl.searchParams.get("status")?.trim() || "";

    const users = await prisma.user.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { email: { contains: q } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        suspendedAt: true,
        suspendedReason: true,
        emailVerifiedAt: true,
        createdAt: true,
        platformAdmin: { select: { role: true, isActive: true } },
        workspaceMemberships: {
          include: {
            workspace: {
              select: {
                id: true,
                name: true,
                slug: true,
                subscriptions: {
                  where: { isCurrent: true },
                  include: { plan: { select: { name: true, code: true, tier: true } } },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ users });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat daftar pengguna." }, { status: 500 });
  }
}
