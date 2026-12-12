import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import {
  logPlatformAudit,
  requireSuperAdminApi,
  requireSuperAdminMfaApi,
} from "@/lib/admin-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  getGatewayStatusSummary,
  requestGatewayCommand,
} from "@/lib/whatsapp/gateway-client";

const commandSchema = z.object({
  action: z.enum(["CONNECT", "RECONNECT", "DISCONNECT"]),
});

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  Pragma: "no-cache",
};

export async function GET(req: NextRequest) {
  try {
    const { session, admin, user } = await requireSuperAdminApi();
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(
      `admin-wa-gateway-get:${user.id}:${ip}`,
      60,
      60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan status QR. Tunggu beberapa detik." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(limit.retryAfterSeconds),
          },
        }
      );
    }

    const mfaAuthorized = admin.mfaEnabled && session.mfaVerified;
    const summary = await getGatewayStatusSummary({
      includeDecryptedQr: mfaAuthorized,
    });

    return NextResponse.json(
      {
        mfaAuthorized,
        gateway: summary,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat status WhatsApp Gateway." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user: actor } = await requireSuperAdminMfaApi();
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(
      `admin-wa-gateway:${actor.id}:${ip}`,
      20,
      60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak perintah gateway. Silakan tunggu sebentar." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(limit.retryAfterSeconds),
          },
        }
      );
    }

    const body = await req.json();
    const parsed = commandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Perintah WhatsApp Gateway tidak valid." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { action } = parsed.data;
    const summary = await requestGatewayCommand(action);

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: `WHATSAPP_GATEWAY_${action}`,
      targetType: "WHATSAPP_GATEWAY",
      targetId: summary.id,
      summary: `Mengirim perintah ${action} ke WhatsApp Gateway Baileys`,
      metadata: { action, status: summary.status },
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        mfaAuthorized: true,
        gateway: summary,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: "Gagal memproses perintah WhatsApp Gateway." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
