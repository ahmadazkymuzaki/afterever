import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { downgradeWorkspaceToFree } from "@/lib/subscriptions";

export async function POST(req: NextRequest) {
  try {
    const { user, workspace, role } = await requireWorkspaceApi();
    if (role !== "OWNER") {
      return NextResponse.json(
        { error: "Hanya Owner workspace yang dapat mengubah paket langganan." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const reason = typeof body?.reason === "string" ? body.reason : undefined;
    const subscription = await downgradeWorkspaceToFree(
      workspace.id,
      user.id,
      reason
    );

    return NextResponse.json({
      subscription,
      message:
        "Paket workspace telah diubah ke Gratis (Free). Seluruh data pernikahan Anda tetap tersimpan aman.",
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal mengubah paket ke Gratis." },
      { status: 500 }
    );
  }
}
