import { NextRequest, NextResponse } from "next/server";
import {
  destroyAdminSession,
  getCurrentAdminSession,
  logPlatformAudit,
} from "@/lib/admin-auth";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const session = await getCurrentAdminSession();
  const ip = getClientIp(req.headers);
  await destroyAdminSession({
    requestHeaders: req.headers,
    requestUrl: req.url,
    ipAddress: ip,
  });

  if (session) {
    await logPlatformAudit({
      actorUserId: session.admin.user.id,
      actorEmail: session.admin.user.email,
      action: "ADMIN_LOGOUT",
      targetType: "ADMIN",
      targetId: session.admin.id,
      summary: `Super Admin ${session.admin.user.email} keluar dari portal admin`,
      ipAddress: getClientIp(req.headers),
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
