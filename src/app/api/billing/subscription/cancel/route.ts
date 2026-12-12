import { NextRequest, NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { cancelWorkspaceSubscription } from "@/lib/subscriptions";

export async function POST(req: NextRequest) {
  try {
    const { user, workspace, role } = await requireWorkspaceApi();
    if (role !== "OWNER") {
      return NextResponse.json(
        { error: "Hanya Owner workspace yang dapat membatalkan langganan." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const reason = typeof body?.reason === "string" ? body.reason : undefined;
    const subscription = await cancelWorkspaceSubscription(
      workspace.id,
      user.id,
      reason
    );

    return NextResponse.json({
      subscription,
      message:
        "Langganan dibatalkan. Anda tetap dapat menggunakan fitur hingga akhir periode berjalan, dan seluruh data tetap aman.",
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Subscription Cancel] Error:", err);
    return NextResponse.json(
      { error: "Gagal membatalkan langganan." },
      { status: 500 }
    );
  }
}
