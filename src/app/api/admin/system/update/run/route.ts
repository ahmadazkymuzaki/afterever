import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminMfaApi } from "@/lib/admin-auth";
import { getClientIp } from "@/lib/rate-limit";
import { startUpdate, SystemUpdateError } from "@/lib/system-update";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Starts deploy/update.sh in the background. Running code on the server is the most
 * sensitive admin action, so it requires an MFA-verified Super Admin session.
 */
export async function POST(req: NextRequest) {
  try {
    const { user } = await requireSuperAdminMfaApi();
    const run = await startUpdate();
    await logPlatformAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "SYSTEM_UPDATE_RUN",
      targetType: "SYSTEM",
      targetId: run.fromCommit ?? null,
      summary: `Menjalankan update aplikasi dari GitHub (branch ${run.branch}).`,
      metadata: { branch: run.branch, fromCommit: run.fromCommit },
      ipAddress: getClientIp(req.headers),
    });
    return NextResponse.json({ run }, { status: 202 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError || err instanceof SystemUpdateError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memulai update." }, { status: 500 });
  }
}
