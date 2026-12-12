import { NextRequest, NextResponse } from "next/server";
import { processTripayCallback } from "@/lib/payments/service";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, message: "Payload JSON tidak valid." },
        { status: 400 }
      );
    }

    const result = await processTripayCallback({
      rawBody,
      headers: req.headers,
      payload,
    });

    if (result.success) {
      return NextResponse.json({ success: true }, { status: 200 });
    }

    return NextResponse.json(
      { success: false, message: result.message },
      { status: result.status }
    );
  } catch (err) {
    console.error("[Callback TriPay] Error:", err);
    return NextResponse.json(
      { success: false, message: "Gagal memproses callback TriPay." },
      { status: 500 }
    );
  }
}
