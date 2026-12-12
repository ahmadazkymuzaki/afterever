import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdminApi();
    const action = req.nextUrl.searchParams.get("action")?.trim() || "";
    const logs = await prisma.platformAuditLog.findMany({
      where: action ? { action: { contains: action } } : undefined,
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ logs });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat log audit." }, { status: 500 });
  }
}
