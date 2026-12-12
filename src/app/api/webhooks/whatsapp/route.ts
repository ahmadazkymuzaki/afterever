import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getResolvedWhatsAppConfig } from "@/lib/whatsapp-cloud";

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token") ?? "";
  const challenge = req.nextUrl.searchParams.get("hub.challenge") ?? "";

  const cfg = await getResolvedWhatsAppConfig();
  if (!cfg.webhookVerifyToken) {
    return NextResponse.json(
      { error: "Webhook verify token belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const providedBuf = Buffer.from(token, "utf8");
  const expectedBuf = Buffer.from(cfg.webhookVerifyToken, "utf8");
  const matches =
    providedBuf.length > 0 &&
    providedBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(providedBuf, expectedBuf);

  if (mode === "subscribe" && matches) {
    return new NextResponse(challenge, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return NextResponse.json({ error: "Verifikasi webhook ditolak." }, { status: 403 });
}
