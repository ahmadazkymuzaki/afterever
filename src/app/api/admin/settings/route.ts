import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import {
  logPlatformAudit,
  requireSuperAdminApi,
  requireSuperAdminMfaApi,
} from "@/lib/admin-auth";
import { getResolvedEmailConfig } from "@/lib/email/service";
import { getResolvedTripayConfig } from "@/lib/payments/tripay";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { SETTING_BY_KEY, type SettingCategory } from "@/lib/settings/registry";
import {
  getAdminSettingsView,
  SettingsValidationError,
  updatePlatformSettings,
} from "@/lib/settings/service";
import { getResolvedWhatsAppConfig } from "@/lib/whatsapp-cloud";

const patchSchema = z.object({
  settings: z
    .array(
      z.object({
        key: z.string().trim().min(1),
        value: z.string().max(4000).optional(),
        clearSecret: z.boolean().optional(),
      })
    )
    .min(1),
});

async function getSettingsAuxData() {
  const [tripayCfg, waCfg, emailCfg, fileAgg] = await Promise.all([
    getResolvedTripayConfig(),
    getResolvedWhatsAppConfig(),
    getResolvedEmailConfig(),
    prisma.storedFile.aggregate({
      _count: { _all: true },
      _sum: { sizeBytes: true },
    }),
  ]);

  return {
    providerStatus: {
      tripay: {
        enabled: tripayCfg.enabled,
        configured: tripayCfg.isConfigured,
        mode: tripayCfg.mode,
      },
      whatsapp: {
        enabled: waCfg.enabled,
        configured: waCfg.isConfigured,
        provider: waCfg.provider,
      },
      email: {
        enabled: emailCfg.enabled,
        configured: emailCfg.isConfigured,
        provider: emailCfg.provider,
      },
    },
    storageStats: {
      totalFiles: fileAgg._count._all,
      totalBytes: fileAgg._sum.sizeBytes ?? 0,
    },
  };
}

export async function GET(req: NextRequest) {
  try {
    const { session, admin } = await requireSuperAdminApi();
    const rawCat = req.nextUrl.searchParams.get("category")?.toUpperCase();
    const category = rawCat as SettingCategory | undefined;

    const [view, aux] = await Promise.all([
      getAdminSettingsView(category),
      getSettingsAuxData(),
    ]);

    return NextResponse.json({
      ...view,
      ...aux,
      mfaStatus: {
        mfaEnabled: admin.mfaEnabled,
        mfaVerified: session.mfaVerified,
        canManageSecrets: admin.mfaEnabled && session.mfaVerified,
      },
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat konfigurasi platform." },
      { status: 500 }
    );
  }
}

const MFA_PROTECTED_ENDPOINT_KEYS = new Set([
  "smtp_host",
  "smtp_port",
  "email_api_base_url",
  "whatsapp_api_base_url",
  "tripay_callback_url",
]);

export async function PATCH(req: NextRequest) {
  try {
    const { session, admin, user: actor } = await requireSuperAdminApi();
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Format pengaturan tidak valid." },
        { status: 400 }
      );
    }

    const modifiesSecret = parsed.data.settings.some((item) => {
      const def = SETTING_BY_KEY.get(item.key);
      if (MFA_PROTECTED_ENDPOINT_KEYS.has(item.key)) return true;
      if (!def?.isSecret) return false;
      return Boolean(item.clearSecret) || (item.value ?? "").trim().length > 0;
    });

    if (modifiesSecret) {
      await requireSuperAdminMfaApi();
    }

    const result = await updatePlatformSettings(parsed.data.settings, actor.id);

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "UPDATE_PLATFORM_SETTINGS",
      targetType: "SETTING",
      summary: `Memperbarui ${result.updatedKeys.length} konfigurasi platform${
        result.updatedSecretKeys.length > 0
          ? ` (termasuk ${result.updatedSecretKeys.length} kredensial terenkripsi)`
          : ""
      }`,
      metadata: {
        updatedKeys: result.updatedKeys,
        updatedSecretKeys: result.updatedSecretKeys,
        preservedSecretKeys: result.preservedSecretKeys,
      },
      ipAddress: getClientIp(req.headers),
    });

    const [view, aux] = await Promise.all([
      getAdminSettingsView(),
      getSettingsAuxData(),
    ]);

    return NextResponse.json({
      ...view,
      ...aux,
      mfaStatus: {
        mfaEnabled: admin.mfaEnabled,
        mfaVerified: session.mfaVerified,
        canManageSecrets: admin.mfaEnabled && session.mfaVerified,
      },
      updatedKeys: result.updatedKeys,
      updatedSecretKeys: result.updatedSecretKeys,
      preservedSecretKeys: result.preservedSecretKeys,
    });
  } catch (err) {
    if (err instanceof SettingsValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan platform." },
      { status: 500 }
    );
  }
}
