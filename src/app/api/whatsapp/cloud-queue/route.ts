import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireFeature,
} from "@/lib/entitlements";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getResolvedWhatsAppConfig,
  sendWhatsAppCloudMessage,
} from "@/lib/whatsapp-cloud";
import { normalizeWhatsAppPhone } from "@/lib/utils";

const schema = z.object({
  guestId: z.string().min(1),
  messageBody: z.string().min(1).max(3000),
});

export async function POST(req: NextRequest) {
  try {
    const { workspace } = await requireWorkspaceApi();
    await requireFeature(workspace.id, FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD);

    const limit = checkRateLimit(`wa-cloud:${workspace.id}`, 30, 15 * 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak pengiriman pesan WhatsApp. Tunggu beberapa menit." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Input tidak valid." }, { status: 400 });
    }

    const guest = await prisma.guest.findFirst({
      where: { id: parsed.data.guestId, workspaceId: workspace.id },
    });
    if (!guest) {
      return NextResponse.json({ error: "Tamu tidak ditemukan." }, { status: 404 });
    }

    const recipientPhone = normalizeWhatsAppPhone(guest.whatsapp || guest.phone);
    if (!recipientPhone) {
      return NextResponse.json(
        { error: "Tamu tidak memiliki nomor WhatsApp." },
        { status: 400 }
      );
    }

    const waConfig = await getResolvedWhatsAppConfig();
    if (!waConfig.enabled || !waConfig.isConfigured) {
      const queued = await prisma.whatsappMessageQueue.create({
        data: {
          workspaceId: workspace.id,
          guestId: guest.id,
          recipientPhone,
          messageBody: parsed.data.messageBody,
          status: "DISABLED_NO_CREDENTIALS",
          errorMessage:
            "WhatsApp Business Cloud API belum aktif atau belum dikonfigurasi pada Pengaturan Platform. Gunakan WhatsApp Click-to-Chat.",
        },
      });
      return NextResponse.json(
        {
          configured: false,
          queue: queued,
          message:
            "WhatsApp Cloud API belum aktif (kredensial belum aktif/dikonfigurasi). Gunakan fitur WhatsApp Click-to-Chat.",
        },
        { status: 200 }
      );
    }

    const sendRes = await sendWhatsAppCloudMessage({
      toPhone: recipientPhone,
      eventType: "INVITATION_CLOUD_QUEUE",
      textBody: parsed.data.messageBody,
      workspaceId: workspace.id,
    });

    const queue = await prisma.whatsappMessageQueue.create({
      data: {
        workspaceId: workspace.id,
        guestId: guest.id,
        recipientPhone,
        messageBody: parsed.data.messageBody,
        status: sendRes.ok ? "SENT" : "FAILED",
        providerMessageId: sendRes.providerMessageId ?? null,
        sentAt: sendRes.ok ? new Date() : null,
        errorMessage: sendRes.ok ? null : sendRes.rawError || sendRes.message,
      },
    });

    if (!sendRes.ok) {
      return NextResponse.json(
        {
          configured: true,
          queue,
          error: sendRes.message || "Gagal mengirim pesan melalui WhatsApp Cloud API.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ configured: true, queue });
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memproses antrian WhatsApp." }, { status: 500 });
  }
}
