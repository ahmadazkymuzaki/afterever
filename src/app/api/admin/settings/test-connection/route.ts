import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { testEmailConnection } from "@/lib/email/service";
import { testTripayConnection } from "@/lib/payments/tripay";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { testWhatsAppConnection } from "@/lib/whatsapp-cloud";

const schema = z.object({
  provider: z.enum(["TRIPAY", "WHATSAPP", "EMAIL"]),
});

export async function POST(req: NextRequest) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const ip = getClientIp(req.headers);
    const limit = checkRateLimit(
      `admin-test-conn:${actor.id}:${ip}`,
      20,
      60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak uji koneksi. Coba lagi sebentar lagi." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provider uji koneksi tidak valid." },
        { status: 400 }
      );
    }

    const { provider } = parsed.data;
    const result =
      provider === "TRIPAY"
        ? await testTripayConnection()
        : provider === "WHATSAPP"
          ? await testWhatsAppConnection()
          : await testEmailConnection();

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "TEST_PROVIDER_CONNECTION",
      targetType: "SETTING",
      summary: `Uji koneksi ${provider}: ${result.ok ? "BERHASIL" : "GAGAL"}`,
      metadata: { provider, ok: result.ok },
      ipAddress: ip,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal menjalankan uji koneksi provider." },
      { status: 500 }
    );
  }
}
