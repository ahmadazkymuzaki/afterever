import { NextResponse } from "next/server";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { requireSuperAdminApi } from "@/lib/admin-auth";
import { getUpdateRunStatus, getVersionInfo } from "@/lib/system-update";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Current version + progress of the last/ongoing update run (polled by the admin page). */
export async function GET() {
  try {
    await requireSuperAdminApi();
    const [version, run] = await Promise.all([getVersionInfo(), getUpdateRunStatus()]);
    return NextResponse.json({ version, run });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal membaca status sistem." }, { status: 500 });
  }
}
