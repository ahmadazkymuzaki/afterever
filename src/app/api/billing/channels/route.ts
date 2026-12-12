import { NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { fetchTripayPaymentChannels } from "@/lib/payments/tripay";

export async function GET() {
  try {
    await requireWorkspaceApi();
    const result = await fetchTripayPaymentChannels();
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat daftar channel pembayaran TriPay." },
      { status: 500 }
    );
  }
}
