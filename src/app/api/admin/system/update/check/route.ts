import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { getClientIp } from "@/lib/rate-limit";
import { checkForUpdates, SystemUpdateError } from "@/lib/system-update";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Fetches the GitHub remote and reports how far behind the deployed checkout is. */
export async function POST(req: NextRequest) {
  try {
    const { user } = await requireSuperAdminApi();
    const result = await checkForUpdates();
    await logPlatformAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "SYSTEM_UPDATE_CHECK",
      targetType: "SYSTEM",
      summary:
        result.behind > 0
          ? `Cek update: ${result.behind} commit baru tersedia di ${result.branch}.`
          : `Cek update: aplikasi sudah versi terbaru (${result.branch}).`,
      metadata: { behind: result.behind, ahead: result.ahead, branch: result.branch },
      ipAddress: getClientIp(req.headers),
    });
    return NextResponse.json({ check: result });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError || err instanceof SystemUpdateError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memeriksa update." }, { status: 500 });
  }
}
