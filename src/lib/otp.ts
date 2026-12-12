import crypto from "crypto";
import { getSessionSecret } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getPublicPlatformSettings,
  getSettingBoolean,
  getSettingNumber,
} from "@/lib/settings/service";
import { getResolvedEmailConfig, sendPlatformEmail } from "@/lib/email/service";
import {
  getResolvedWhatsAppConfig,
  sendWhatsAppCloudMessage,
} from "@/lib/whatsapp-cloud";
import { normalizeWhatsAppPhone } from "@/lib/utils";

export type OtpChannel = "WHATSAPP" | "EMAIL";
export type OtpPurpose =
  | "ACCOUNT_VERIFY"
  | "LOGIN_OTP"
  | "PASSWORD_RESET"
  | "PHONE_VERIFY";

export class OtpError extends Error {
  status: number;
  retryAfterSeconds?: number;
  constructor(message: string, status = 400, retryAfterSeconds?: number) {
    super(message);
    this.name = "OtpError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function getOtpHmacKey(): string {
  return getSessionSecret();
}

function hashOtpCode(params: {
  salt: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  target: string;
  code: string;
}): string {
  const hmac = crypto
    .createHmac("sha256", getOtpHmacKey())
    .update(
      `${params.salt}:${params.channel}:${params.purpose}:${params.target}:${params.code}`
    )
    .digest("hex");
  return `${params.salt}:${hmac}`;
}

function verifyHashedOtpCode(params: {
  stored: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  target: string;
  code: string;
}): boolean {
  const [salt, expectedHex] = params.stored.split(":");
  if (!salt || !expectedHex) return false;

  const actualFull = hashOtpCode({
    salt,
    channel: params.channel,
    purpose: params.purpose,
    target: params.target,
    code: params.code,
  });
  const actualHex = actualFull.split(":")[1] ?? "";
  const aBuf = Buffer.from(actualHex, "utf8");
  const bBuf = Buffer.from(expectedHex, "utf8");
  return aBuf.length > 0 && aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
}

export function normalizeOtpTarget(channel: OtpChannel, rawTarget: string): string {
  const trimmed = rawTarget.trim();
  if (channel === "EMAIL") {
    return trimmed.toLowerCase();
  }
  const normalized = normalizeWhatsAppPhone(trimmed);
  if (!normalized || normalized.length < 9) {
    throw new OtpError("Format nomor WhatsApp tidak valid.", 400);
  }
  return normalized;
}

export async function getOtpChannelAvailability() {
  const [otpEmailToggle, otpWaToggle, emailCfg, waCfg] = await Promise.all([
    getSettingBoolean("notif_otp_email"),
    getSettingBoolean("notif_otp_whatsapp"),
    getResolvedEmailConfig(),
    getResolvedWhatsAppConfig(),
  ]);

  return {
    emailAvailable: otpEmailToggle && emailCfg.enabled && emailCfg.isConfigured,
    whatsappAvailable: otpWaToggle && waCfg.enabled && waCfg.isConfigured,
  };
}

export async function requestOtpChallenge(params: {
  userId?: string | null;
  recipientName?: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  target: string;
  ipAddress?: string | null;
}) {
  const normalizedTarget = normalizeOtpTarget(params.channel, params.target);

  if (params.channel === "EMAIL") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedTarget)) {
      throw new OtpError("Format alamat email tidak valid.", 400);
    }
    const toggle = await getSettingBoolean("notif_otp_email");
    const emailCfg = await getResolvedEmailConfig();
    if (!toggle || !emailCfg.enabled || !emailCfg.isConfigured) {
      throw new OtpError(
        "Pengiriman OTP via Email belum diaktifkan atau belum dikonfigurasi.",
        503
      );
    }
  } else {
    const toggle = await getSettingBoolean("notif_otp_whatsapp");
    const waCfg = await getResolvedWhatsAppConfig();
    if (!toggle || !waCfg.enabled || !waCfg.isConfigured) {
      throw new OtpError(
        "Pengiriman OTP via WhatsApp Business Cloud API belum diaktifkan atau belum dikonfigurasi.",
        503
      );
    }
  }

  const [
    expiryMinutes,
    maxAttempts,
    cooldownSeconds,
    maxPerTargetHour,
    maxPerIpHour,
    brand,
  ] = await Promise.all([
    getSettingNumber("otp_expiry_minutes", 5),
    getSettingNumber("otp_max_attempts", 5),
    getSettingNumber("otp_cooldown_seconds", 60),
    getSettingNumber("otp_rate_limit_per_phone_hour", 5),
    getSettingNumber("otp_rate_limit_per_ip_hour", 15),
    getPublicPlatformSettings(),
  ]);

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  // Enforce cooldown per target + purpose
  const latestChallenge = await prisma.otpChallenge.findFirst({
    where: {
      channel: params.channel,
      purpose: params.purpose,
      target: normalizedTarget,
    },
    orderBy: { createdAt: "desc" },
  });

  if (latestChallenge) {
    const elapsedSec = Math.floor(
      (now.getTime() - latestChallenge.createdAt.getTime()) / 1000
    );
    if (elapsedSec < cooldownSeconds) {
      const waitSec = cooldownSeconds - elapsedSec;
      throw new OtpError(
        `Harap tunggu ${waitSec} detik sebelum meminta kode OTP baru.`,
        429,
        waitSec
      );
    }
  }

  // Enforce hourly per-target rate limit
  const targetHourCount = await prisma.otpChallenge.count({
    where: {
      channel: params.channel,
      target: normalizedTarget,
      createdAt: { gte: oneHourAgo },
    },
  });
  if (targetHourCount >= maxPerTargetHour) {
    throw new OtpError(
      "Batas pengiriman OTP per jam untuk tujuan ini telah tercapai. Silakan coba lagi nanti.",
      429,
      3600
    );
  }

  // Enforce hourly per-IP rate limit
  if (params.ipAddress && params.ipAddress !== "unknown") {
    const ipHourCount = await prisma.otpChallenge.count({
      where: {
        ipAddress: params.ipAddress,
        createdAt: { gte: oneHourAgo },
      },
    });
    if (ipHourCount >= maxPerIpHour) {
      throw new OtpError(
        "Terlalu banyak permintaan OTP dari alamat IP Anda. Coba lagi dalam beberapa saat.",
        429,
        3600
      );
    }
  }

  // Generate 6-digit OTP and invalidate prior unconsumed challenges for same target+purpose
  const code = String(crypto.randomInt(100_000, 1_000_000));
  const salt = crypto.randomBytes(12).toString("hex");
  const codeHash = hashOtpCode({
    salt,
    channel: params.channel,
    purpose: params.purpose,
    target: normalizedTarget,
    code,
  });
  const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

  await prisma.otpChallenge.updateMany({
    where: {
      channel: params.channel,
      purpose: params.purpose,
      target: normalizedTarget,
      consumedAt: null,
    },
    data: { consumedAt: now },
  });

  const challenge = await prisma.otpChallenge.create({
    data: {
      userId: params.userId ?? null,
      channel: params.channel,
      purpose: params.purpose,
      target: normalizedTarget,
      codeHash,
      attempts: 0,
      maxAttempts,
      expiresAt,
      ipAddress: params.ipAddress ?? null,
    },
  });

  let deliveryLogId: string | undefined;
  let sendOk = false;
  let sendMessage = "";

  if (params.channel === "EMAIL") {
    const emailRes = await sendPlatformEmail({
      to: normalizedTarget,
      event: "OTP",
      recipientName: params.recipientName,
      data: {
        code,
        ttlMinutes: expiryMinutes,
      },
      userId: params.userId,
    });
    sendOk = emailRes.ok;
    sendMessage = emailRes.message;
    deliveryLogId = emailRes.deliveryLogId;
  } else {
    const waCfg = await getResolvedWhatsAppConfig();
    const messageText = waCfg.otpMessageTemplate
      .replaceAll("{{platform_name}}", brand.platformName)
      .replaceAll("{{code}}", code)
      .replaceAll("{{ttl_minutes}}", String(expiryMinutes));

    const useTemplate =
      waCfg.provider === "META_CLOUD_API" && waCfg.otpUseTemplateApi;

    const waRes = await sendWhatsAppCloudMessage({
      toPhone: normalizedTarget,
      eventType: `OTP_${params.purpose}`,
      template: useTemplate
        ? {
            name: waCfg.otpTemplateName,
            languageCode: waCfg.otpTemplateLanguage,
            bodyParameters: [code],
          }
        : undefined,
      textBody: useTemplate ? undefined : messageText,
      isSensitive: true,
      expiresAt: challenge.expiresAt,
      otpChallengeId: challenge.id,
      idempotencyKey: `otp:${challenge.id}`,
      userId: params.userId,
      awaitDeliveryMs: waCfg.provider === "BAILEYS_QR" ? 2_500 : 0,
    });
    sendOk = waRes.ok;
    sendMessage = waRes.message;
    deliveryLogId = waRes.deliveryLogId;
  }

  if (deliveryLogId) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { deliveryLogId },
    });
  }

  if (!sendOk) {
    // Invalidate challenge immediately if provider refused to deliver
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });
    throw new OtpError(sendMessage || "Gagal mengirimkan kode OTP.", 502);
  }

  return {
    challengeId: challenge.id,
    channel: params.channel,
    target: normalizedTarget,
    expiresAt: challenge.expiresAt,
    cooldownSeconds,
    expiryMinutes,
  };
}

export async function verifyOtpChallenge(params: {
  channel: OtpChannel;
  purpose: OtpPurpose;
  target: string;
  code: string;
}) {
  const normalizedTarget = normalizeOtpTarget(params.channel, params.target);
  const cleanCode = params.code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new OtpError("Kode OTP harus terdiri dari 6 digit angka.", 400);
  }

  const challenge = await prisma.otpChallenge.findFirst({
    where: {
      channel: params.channel,
      purpose: params.purpose,
      target: normalizedTarget,
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!challenge) {
    throw new OtpError(
      "Kode OTP tidak ditemukan atau sudah digunakan. Silakan minta kode baru.",
      400
    );
  }

  const now = new Date();
  if (now > challenge.expiresAt) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: now },
    });
    throw new OtpError("Kode OTP telah kedaluwarsa. Silakan kirim ulang kode.", 400);
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: now },
    });
    throw new OtpError(
      "Batas percobaan verifikasi OTP terlampaui. Silakan minta kode baru.",
      429
    );
  }

  const matches = verifyHashedOtpCode({
    stored: challenge.codeHash,
    channel: params.channel,
    purpose: params.purpose,
    target: normalizedTarget,
    code: cleanCode,
  });

  if (!matches) {
    const inc = await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: {
        attempts: { increment: 1 },
      },
      select: { attempts: true, maxAttempts: true },
    });
    const exhausted = inc.attempts >= inc.maxAttempts;
    if (exhausted) {
      await prisma.otpChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null },
        data: { consumedAt: now },
      });
    }
    const remaining = Math.max(0, inc.maxAttempts - inc.attempts);
    throw new OtpError(
      exhausted
        ? "Kode OTP salah dan batas percobaan telah habis. Silakan minta kode baru."
        : `Kode OTP tidak sesuai. Sisa percobaan: ${remaining}.`,
      exhausted ? 429 : 400
    );
  }

  const claimed = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (claimed.count !== 1) {
    throw new OtpError(
      "Kode OTP sudah digunakan. Silakan minta kode baru.",
      400
    );
  }

  // Persist account verification flags on User record when matched
  let userId = challenge.userId;
  if (!userId) {
    if (params.channel === "EMAIL") {
      const user = await prisma.user.findUnique({
        where: { email: normalizedTarget },
        select: { id: true },
      });
      userId = user?.id ?? null;
    } else {
      const localPhone = normalizedTarget.startsWith("62")
        ? `0${normalizedTarget.slice(2)}`
        : normalizedTarget;
      const profile = await prisma.userProfile.findFirst({
        where: { OR: [{ phone: normalizedTarget }, { phone: localPhone }] },
        select: { userId: true },
      });
      userId = profile?.userId ?? null;
    }
  }

  if (userId) {
    if (
      params.channel === "EMAIL" &&
      (params.purpose === "ACCOUNT_VERIFY" || params.purpose === "LOGIN_OTP")
    ) {
      await prisma.user.updateMany({
        where: { id: userId, email: normalizedTarget },
        data: { emailVerifiedAt: now },
      });
    } else if (
      params.channel === "WHATSAPP" &&
      (params.purpose === "ACCOUNT_VERIFY" ||
        params.purpose === "PHONE_VERIFY" ||
        params.purpose === "LOGIN_OTP")
    ) {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: { phoneVerifiedAt: now },
        });
        if (params.purpose === "PHONE_VERIFY") {
          await tx.userProfile.upsert({
            where: { userId },
            create: { userId, phone: normalizedTarget },
            update: { phone: normalizedTarget },
          });
        }
      });
    }
  }

  return {
    verified: true,
    challengeId: challenge.id,
    userId,
    channel: params.channel,
    purpose: params.purpose,
    target: normalizedTarget,
  };
}
