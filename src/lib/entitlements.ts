import { NextResponse } from "next/server";
import { differenceInCalendarDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { FEATURE_KEYS, type FeatureKey } from "@/lib/saas-defaults";
import { reconcileWorkspaceSubscription } from "@/lib/subscriptions";

export class EntitlementError extends Error {
  status: number;
  code: string;
  featureKey: string;
  upgradeUrl: string;

  constructor(
    message: string,
    featureKey: string,
    upgradeUrl = "/app/billing/plans"
  ) {
    super(message);
    this.name = "EntitlementError";
    this.status = 403;
    this.code = "SUBSCRIPTION_REQUIRED";
    this.featureKey = featureKey;
    this.upgradeUrl = upgradeUrl;
  }
}

export function entitlementErrorResponse(err: EntitlementError) {
  return NextResponse.json(
    {
      error: err.message,
      code: err.code,
      feature: err.featureKey,
      upgradeUrl: err.upgradeUrl,
    },
    { status: err.status }
  );
}

export interface WorkspaceEntitlementSummary {
  subscription: {
    id: string;
    status: string;
    startedAt: Date;
    trialEndsAt: Date | null;
    expiresAt: Date | null;
    renewsAt: Date | null;
    gracePeriodEndsAt: Date | null;
    cancelledAt: Date | null;
    autoRenew: boolean;
  };
  plan: {
    id: string;
    code: string;
    tier: string;
    name: string;
    priceIdr: number;
    billingInterval: string;
  };
  effectivePlan: {
    id: string;
    code: string;
    tier: string;
    name: string;
  };
  effectiveTier: "FREE" | "PREMIUM" | "LIFETIME";
  isExpired: boolean;
  isGracePeriod: boolean;
  daysRemaining: number | null;
  limits: {
    maxGuests: number; // -1 means unlimited
    maxPublishedInvitations: number; // -1 means unlimited
    maxStorageMb: number;
  };
  features: {
    mahar: boolean;
    seserahan: boolean;
    vendors: boolean;
    premiumInvitations: boolean;
    qrCheckin: boolean;
    advancedReports: boolean;
    seating: boolean;
    whatsappCloud: boolean;
  };
  usage: {
    guestCount: number;
    storageBytes: number;
    publishedInvitations: number;
  };
}

function parseEntitlementMap(
  entitlements: Array<{
    featureKey: string;
    valueType: string;
    boolValue: boolean;
    intValue: number | null;
  }>
) {
  const byKey = new Map(entitlements.map((e) => [e.featureKey, e]));
  const getBool = (key: FeatureKey) => Boolean(byKey.get(key)?.boolValue);
  const getLimit = (key: FeatureKey, fallback: number) =>
    byKey.get(key)?.intValue ?? fallback;

  return {
    limits: {
      maxGuests: getLimit(FEATURE_KEYS.MAX_GUESTS, 50),
      maxPublishedInvitations: getLimit(FEATURE_KEYS.MAX_PUBLISHED_INVITATIONS, 1),
      maxStorageMb: getLimit(FEATURE_KEYS.MAX_STORAGE_MB, 50),
    },
    features: {
      mahar: getBool(FEATURE_KEYS.FEATURE_MAHAR),
      seserahan: getBool(FEATURE_KEYS.FEATURE_SESERAHAN),
      vendors: getBool(FEATURE_KEYS.FEATURE_VENDORS),
      premiumInvitations: getBool(FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS),
      qrCheckin: getBool(FEATURE_KEYS.FEATURE_QR_CHECKIN),
      advancedReports: getBool(FEATURE_KEYS.FEATURE_ADVANCED_REPORTS),
      seating: getBool(FEATURE_KEYS.FEATURE_SEATING),
      whatsappCloud: getBool(FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD),
    },
  };
}

export async function getWorkspaceEntitlements(
  workspaceId: string
): Promise<WorkspaceEntitlementSummary> {
  const current = await reconcileWorkspaceSubscription(workspaceId);
  const now = new Date();

  const hasPaidOrTrialAccess =
    current.status === "ACTIVE" ||
    current.status === "TRIAL" ||
    current.status === "PAST_DUE" ||
    (current.status === "CANCELLED" &&
      current.expiresAt !== null &&
      current.expiresAt.getTime() > now.getTime());

  let effectivePlan = current.plan;
  if (!hasPaidOrTrialAccess && current.plan.tier !== "FREE") {
    effectivePlan = await prisma.subscriptionPlan.findUniqueOrThrow({
      where: { code: "FREE" },
      include: { entitlements: true },
    });
  }

  const parsed = parseEntitlementMap(effectivePlan.entitlements);

  const [guestCount, storageAgg, publishedInvitations] = await Promise.all([
    prisma.guest.count({ where: { workspaceId } }),
    prisma.storedFile.aggregate({
      where: { workspaceId },
      _sum: { sizeBytes: true },
    }),
    prisma.invitation.count({
      where: { workspaceId, isPublished: true },
    }),
  ]);

  const expiryTarget =
    current.status === "TRIAL" ? current.trialEndsAt ?? current.expiresAt : current.expiresAt;
  const daysRemaining = expiryTarget
    ? differenceInCalendarDays(expiryTarget, now)
    : null;

  return {
    subscription: {
      id: current.id,
      status: current.status,
      startedAt: current.startedAt,
      trialEndsAt: current.trialEndsAt,
      expiresAt: current.expiresAt,
      renewsAt: current.renewsAt,
      gracePeriodEndsAt: current.gracePeriodEndsAt,
      cancelledAt: current.cancelledAt,
      autoRenew: current.autoRenew,
    },
    plan: {
      id: current.plan.id,
      code: current.plan.code,
      tier: current.plan.tier,
      name: current.plan.name,
      priceIdr: current.plan.priceIdr,
      billingInterval: current.plan.billingInterval,
    },
    effectivePlan: {
      id: effectivePlan.id,
      code: effectivePlan.code,
      tier: effectivePlan.tier,
      name: effectivePlan.name,
    },
    effectiveTier: effectivePlan.tier as "FREE" | "PREMIUM" | "LIFETIME",
    isExpired: current.status === "EXPIRED" || (!hasPaidOrTrialAccess && current.plan.tier !== "FREE"),
    isGracePeriod: current.status === "PAST_DUE",
    daysRemaining,
    limits: parsed.limits,
    features: parsed.features,
    usage: {
      guestCount,
      storageBytes: storageAgg._sum.sizeBytes ?? 0,
      publishedInvitations,
    },
  };
}

const FEATURE_LABELS: Record<string, string> = {
  [FEATURE_KEYS.FEATURE_MAHAR]: "Manajemen Mahar",
  [FEATURE_KEYS.FEATURE_SESERAHAN]: "Manajemen Seserahan",
  [FEATURE_KEYS.FEATURE_VENDORS]: "Manajemen Vendor Privat",
  [FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS]: "Template Undangan Premium",
  [FEATURE_KEYS.FEATURE_QR_CHECKIN]: "QR Check-in Hari-H",
  [FEATURE_KEYS.FEATURE_ADVANCED_REPORTS]: "Laporan & Ekspor Lanjutan",
  [FEATURE_KEYS.FEATURE_SEATING]: "Denah Duduk Resepsi",
  [FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD]: "Antrean WhatsApp Cloud API",
};

export async function requireFeature(
  workspaceId: string,
  featureKey: FeatureKey
): Promise<WorkspaceEntitlementSummary> {
  const summary = await getWorkspaceEntitlements(workspaceId);
  const map: Record<string, boolean> = {
    [FEATURE_KEYS.FEATURE_MAHAR]: summary.features.mahar,
    [FEATURE_KEYS.FEATURE_SESERAHAN]: summary.features.seserahan,
    [FEATURE_KEYS.FEATURE_VENDORS]: summary.features.vendors,
    [FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS]: summary.features.premiumInvitations,
    [FEATURE_KEYS.FEATURE_QR_CHECKIN]: summary.features.qrCheckin,
    [FEATURE_KEYS.FEATURE_ADVANCED_REPORTS]: summary.features.advancedReports,
    [FEATURE_KEYS.FEATURE_SEATING]: summary.features.seating,
    [FEATURE_KEYS.FEATURE_WHATSAPP_CLOUD]: summary.features.whatsappCloud,
  };

  if (!map[featureKey]) {
    const label = FEATURE_LABELS[featureKey] ?? featureKey;
    const reason = summary.isExpired
      ? `Langganan Anda telah berakhir (${summary.plan.name}). Data Anda tetap tersimpan aman—silakan perpanjang paket untuk menggunakan ${label}.`
      : `Fitur ${label} tersedia pada paket Premium atau Lifetime. Silakan upgrade langganan Anda.`;
    throw new EntitlementError(reason, featureKey);
  }

  return summary;
}

export async function requireGuestCapacity(
  workspaceId: string,
  addCount = 1
): Promise<WorkspaceEntitlementSummary> {
  const summary = await getWorkspaceEntitlements(workspaceId);
  const maxGuests = summary.limits.maxGuests;
  if (maxGuests >= 0 && summary.usage.guestCount + addCount > maxGuests) {
    throw new EntitlementError(
      `Batas maksimal ${maxGuests} tamu untuk paket ${summary.effectivePlan.name} telah tercapai (saat ini ${summary.usage.guestCount} tamu). Upgrade paket untuk kapasitas tamu lebih besar.`,
      FEATURE_KEYS.MAX_GUESTS
    );
  }
  return summary;
}

export async function requireStorageCapacity(
  workspaceId: string,
  addBytes: number
): Promise<WorkspaceEntitlementSummary> {
  const summary = await getWorkspaceEntitlements(workspaceId);
  const maxMb = summary.limits.maxStorageMb;
  if (maxMb >= 0 && summary.usage.storageBytes + addBytes > maxMb * 1024 * 1024) {
    throw new EntitlementError(
      `Kuota penyimpanan ${maxMb} MB untuk paket ${summary.effectivePlan.name} tidak mencukupi. Upgrade paket untuk memperluas penyimpanan.`,
      FEATURE_KEYS.MAX_STORAGE_MB
    );
  }
  return summary;
}

export async function requireInvitationTemplateAllowed(
  workspaceId: string,
  templateId: string
): Promise<WorkspaceEntitlementSummary> {
  const template = await prisma.invitationTemplate.findUnique({
    where: { id: templateId },
    select: { id: true, name: true, isPremium: true },
  });
  const summary = await getWorkspaceEntitlements(workspaceId);
  if (template?.isPremium && !summary.features.premiumInvitations) {
    throw new EntitlementError(
      `Template undangan "${template.name}" memerlukan paket Premium atau Lifetime.`,
      FEATURE_KEYS.FEATURE_PREMIUM_INVITATIONS
    );
  }
  return summary;
}
