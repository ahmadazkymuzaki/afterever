import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { sendPlatformEmail } from "@/lib/email/service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getPublicPlatformSettings } from "@/lib/settings/service";
import { sendWhatsAppCloudMessage } from "@/lib/whatsapp-cloud";

const schema = z.object({
  channel: z.enum(["EMAIL", "WHATSAPP"]),
  recipient: z.string().trim().min(4).max(160),
  message: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(
      `admin-test-send:${actor.id}:${ip}`,
      10,
      60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Batas pengiriman pesan uji tercapai. Tunggu sebentar." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Format tujuan pesan uji tidak valid." },
        { status: 400 }
      );
    }

    const { channel, recipient, message } = parsed.data;
    const brand = await getPublicPlatformSettings();

    if (channel === "EMAIL") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
        return NextResponse.json(
          { error: "Format email tujuan tidak valid." },
          { status: 400 }
        );
      }

      const res = await sendPlatformEmail({
        to: recipient,
        event: "TEST_EMAIL",
        recipientName: actor.name,
        data: { message },
        userId: actor.id,
        allowWhenDisabled: true,
      });

      await logPlatformAudit({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "SEND_TEST_EMAIL",
        targetType: "SETTING",
        summary: `Kirim email tes ke ${recipient}: ${res.status}`,
        metadata: { ok: res.ok, status: res.status },
        ipAddress: ip,
      });

      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    const waText =
      message ||
      `[${brand.platformName}] Pesan uji WhatsApp Business Cloud API dari Konsol Super Admin berhasil dikirim.`;
    const res = await sendWhatsAppCloudMessage({
      toPhone: recipient,
      eventType: "TEST_MESSAGE",
      textBody: waText,
      userId: actor.id,
      allowWhenDisabled: true,
      awaitDeliveryMs: 4_000,
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "SEND_TEST_WHATSAPP",
      targetType: "SETTING",
      summary: `Kirim pesan tes WhatsApp ke ${recipient}: ${res.status}`,
      metadata: { ok: res.ok, status: res.status },
      ipAddress: ip,
    });

    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal mengirim pesan tes." },
      { status: 500 }
    );
  }
}
