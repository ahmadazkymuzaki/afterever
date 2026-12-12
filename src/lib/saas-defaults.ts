import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ensureCentralizedSettingsSeeded } from "@/lib/settings/service";

export const FEATURE_KEYS = {
  MAX_GUESTS: "max_guests",
  MAX_PUBLISHED_INVITATIONS: "max_published_invitations",
  MAX_STORAGE_MB: "max_storage_mb",
  FEATURE_MAHAR: "feature_mahar",
  FEATURE_SESERAHAN: "feature_seserahan",
  FEATURE_VENDORS: "feature_vendors",
  FEATURE_PREMIUM_INVITATIONS: "feature_premium_invitations",
  FEATURE_QR_CHECKIN: "feature_qr_checkin",
  FEATURE_ADVANCED_REPORTS: "feature_advanced_reports",
  FEATURE_SEATING: "feature_seating",
  FEATURE_WHATSAPP_CLOUD: "feature_whatsapp_cloud",
} as const;

export type FeatureKey = (typeof FEATURE_KEYS)[keyof typeof FEATURE_KEYS];

export interface EntitlementSeed {
  featureKey: FeatureKey;
  valueType: "BOOLEAN" | "LIMIT";
  boolValue: boolean;
  intValue: number | null;
  label: string;
}

export interface PlanSeed {
  code: string;
  tier: "FREE" | "PREMIUM" | "LIFETIME";
  name: string;
  description: string;
  priceIdr: number;
  billingInterval: "FREE" | "MONTHLY" | "YEARLY" | "LIFETIME";
  durationDays: number | null;
  trialDays: number;
  gracePeriodDays: number;
  isActive: boolean;
  isPopular: boolean;
  isDefault: boolean;
  sortOrder: number;
  entitlements: EntitlementSeed[];
}

export const DEFAULT_PLANS: PlanSeed[] = [
  {
    code: "FREE",
    tier: "FREE",
    name: "Gratis",
    description:
      "Cocok untuk mulai menyusun checklist, anggaran dasar, dan undangan digital sederhana bersama pasangan.",
    priceIdr: 0,
    billingInterval: "FREE",
    durationDays: null,
    trialDays: 0,
    gracePeriodDays: 0,
    isActive: true,
    isPopular: false,
    isDefault: true,
    sortOrder: 1,
    entitlements: [
      {
        featureKey: FEATURE_KEYS.MAX_GUESTS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 50,
        label: "Maksimal 50 Tamu",
      },
      {
        featureKey: FEATURE_KEYS.MAX_PUBLISHED_INVITATIONS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 1,
        label: "1 Undangan Digital Dasar",
      },
      {
        featureKey: FEATURE_KEYS.MAX_STORAGE_MB,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 50,
        label: "Penyimpanan File 50 MB",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_MAHAR,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "Manajemen Mahar",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SESERAHAN,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "Manajemen Seserahan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_VENDORS,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "Manajemen Vendor Privat",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "Template Undangan Premium",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_QR_CHECKIN,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "QR Check-in Hari-H",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_ADVANCED_REPORTS,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "Laporan & Ekspor Lanjutan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SEATING,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "Denah Duduk Resepsi",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD,
        valueType: "BOOLEAN",
        boolValue: false,
        intValue: null,
        label: "Antrean WhatsApp Cloud API",
      },
    ],
  },
  {
    code: "PREMIUM_MONTHLY",
    tier: "PREMIUM",
    name: "Premium Bulanan",
    description:
      "Akses penuh seluruh modul persiapan pernikahan, mahar, seserahan, vendor, denah duduk, dan QR check-in.",
    priceIdr: 99000,
    billingInterval: "MONTHLY",
    durationDays: 30,
    trialDays: 7,
    gracePeriodDays: 7,
    isActive: true,
    isPopular: true,
    isDefault: false,
    sortOrder: 2,
    entitlements: [
      {
        featureKey: FEATURE_KEYS.MAX_GUESTS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 500,
        label: "Hingga 500 Tamu Undangan",
      },
      {
        featureKey: FEATURE_KEYS.MAX_PUBLISHED_INVITATIONS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 5,
        label: "Hingga 5 Undangan Digital",
      },
      {
        featureKey: FEATURE_KEYS.MAX_STORAGE_MB,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 500,
        label: "Penyimpanan File 500 MB",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_MAHAR,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Mahar",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SESERAHAN,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Seserahan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_VENDORS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Vendor Privat",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Template Undangan Premium",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_QR_CHECKIN,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "QR Check-in Hari-H",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_ADVANCED_REPORTS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Laporan & Ekspor Lanjutan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SEATING,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Denah Duduk Resepsi",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Antrean WhatsApp Cloud API",
      },
    ],
  },
  {
    code: "PREMIUM_YEARLY",
    tier: "PREMIUM",
    name: "Premium Tahunan",
    description:
      "Hemat 33% untuk persiapan pernikahan jangka panjang sepanjang tahun hingga arsip pasca-nikah.",
    priceIdr: 799000,
    billingInterval: "YEARLY",
    durationDays: 365,
    trialDays: 7,
    gracePeriodDays: 14,
    isActive: true,
    isPopular: false,
    isDefault: false,
    sortOrder: 3,
    entitlements: [
      {
        featureKey: FEATURE_KEYS.MAX_GUESTS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 1500,
        label: "Hingga 1.500 Tamu Undangan",
      },
      {
        featureKey: FEATURE_KEYS.MAX_PUBLISHED_INVITATIONS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 10,
        label: "Hingga 10 Undangan Digital",
      },
      {
        featureKey: FEATURE_KEYS.MAX_STORAGE_MB,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 2048,
        label: "Penyimpanan File 2 GB",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_MAHAR,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Mahar",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SESERAHAN,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Seserahan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_VENDORS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Vendor Privat",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Template Undangan Premium",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_QR_CHECKIN,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "QR Check-in Hari-H",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_ADVANCED_REPORTS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Laporan & Ekspor Lanjutan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SEATING,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Denah Duduk Resepsi",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Antrean WhatsApp Cloud API",
      },
    ],
  },
  {
    code: "LIFETIME",
    tier: "LIFETIME",
    name: "Lifetime Sekali Bayar",
    description:
      "Sekali bayar untuk akses selamanya termasuk seluruh fitur Premium, kapasitas tamu tanpa batas, dan arsip kenangan permanen.",
    priceIdr: 1499000,
    billingInterval: "LIFETIME",
    durationDays: null,
    trialDays: 0,
    gracePeriodDays: 0,
    isActive: true,
    isPopular: false,
    isDefault: false,
    sortOrder: 4,
    entitlements: [
      {
        featureKey: FEATURE_KEYS.MAX_GUESTS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: -1,
        label: "Tamu Undangan Tanpa Batas",
      },
      {
        featureKey: FEATURE_KEYS.MAX_PUBLISHED_INVITATIONS,
        valueType: "LIMIT",
        boolValue: true,
        intValue: -1,
        label: "Undangan Digital Tanpa Batas",
      },
      {
        featureKey: FEATURE_KEYS.MAX_STORAGE_MB,
        valueType: "LIMIT",
        boolValue: true,
        intValue: 5120,
        label: "Penyimpanan File 5 GB",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_MAHAR,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Mahar",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SESERAHAN,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Seserahan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_VENDORS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Manajemen Vendor Privat",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Template Undangan Premium",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_QR_CHECKIN,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "QR Check-in Hari-H",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_ADVANCED_REPORTS,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Laporan & Ekspor Lanjutan",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_SEATING,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Denah Duduk Resepsi",
      },
      {
        featureKey: FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD,
        valueType: "BOOLEAN",
        boolValue: true,
        intValue: null,
        label: "Antrean WhatsApp Cloud API",
      },
    ],
  },
];

export const DEFAULT_PLATFORM_SETTINGS: Array<{
  key: string;
  value: string;
  category: string;
  description: string;
}> = [
  {
    key: "platform_name",
    value: "EverAfter",
    category: "GENERAL",
    description: "Nama merek platform SaaS",
  },
  {
    key: "allow_free_plan",
    value: "true",
    category: "BILLING",
    description: "Izinkan pelanggan baru memulai dengan paket Gratis",
  },
  {
    key: "default_plan_code",
    value: "FREE",
    category: "BILLING",
    description: "Kode paket bawaan saat workspace baru dibuat",
  },
  {
    key: "default_grace_period_days",
    value: "7",
    category: "BILLING",
    description: "Masa tenggang standar setelah langganan berakhir (hari)",
  },
  {
    key: "require_email_verification",
    value: "false",
    category: "SECURITY",
    description: "Wajibkan verifikasi email sebelum masuk onboarding",
  },
  {
    key: "active_payment_providers",
    value: "TRIPAY",
    category: "PAYMENT",
    description: "Gateway pembayaran resmi SaaS (TriPay Closed Payment API)",
  },
  {
    key: "support_email",
    value: "halo@everafter.id",
    category: "GENERAL",
    description: "Email dukungan pelanggan",
  },
  {
    key: "support_whatsapp",
    value: "6281200000000",
    category: "GENERAL",
    description: "Nomor WhatsApp dukungan pelanggan",
  },
];

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Ensures baseline SaaS subscription plans, entitlements, and platform settings exist.
 * Idempotent: creates missing rows without overwriting admin-customized pricing or values.
 */
export async function ensureDefaultPlansAndSettings(client: DbClient = prisma) {
  for (const planSeed of DEFAULT_PLANS) {
    const existing = await client.subscriptionPlan.findUnique({
      where: { code: planSeed.code },
      include: { entitlements: true },
    });

    const plan =
      existing ??
      (await client.subscriptionPlan.create({
        data: {
          code: planSeed.code,
          tier: planSeed.tier,
          name: planSeed.name,
          description: planSeed.description,
          priceIdr: planSeed.priceIdr,
          billingInterval: planSeed.billingInterval,
          durationDays: planSeed.durationDays,
          trialDays: planSeed.trialDays,
          gracePeriodDays: planSeed.gracePeriodDays,
          isActive: planSeed.isActive,
          isPopular: planSeed.isPopular,
          isDefault: planSeed.isDefault,
          sortOrder: planSeed.sortOrder,
        },
        include: { entitlements: true },
      }));

    const existingKeys = new Set(plan.entitlements.map((e) => e.featureKey));
    for (const ent of planSeed.entitlements) {
      if (!existingKeys.has(ent.featureKey)) {
        await client.subscriptionEntitlement.create({
          data: {
            planId: plan.id,
            featureKey: ent.featureKey,
            valueType: ent.valueType,
            boolValue: ent.boolValue,
            intValue: ent.intValue,
            label: ent.label,
          },
        });
      }
    }
  }

  await ensureCentralizedSettingsSeeded(client);
}
