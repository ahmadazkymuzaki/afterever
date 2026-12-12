import { getPublicPlatformSettings, getSettingBoolean } from "@/lib/settings/service";
import { getResolvedEmailConfig, sendPlatformEmail } from "@/lib/email/service";
import type { EmailTemplateEvent } from "@/lib/email/templates";
import {
  getResolvedWhatsAppConfig,
  sendWhatsAppCloudMessage,
} from "@/lib/whatsapp-cloud";

export type NotificationEventKey =
  | "otp"
  | "registration"
  | "email_verification"
  | "password_reset"
  | "payment_success"
  | "payment_failed"
  | "subscription_expiring"
  | "invoice"
  | "platform_announcement";

const EVENT_TO_EMAIL_TEMPLATE: Record<NotificationEventKey, EmailTemplateEvent> = {
  otp: "OTP",
  registration: "REGISTRATION",
  email_verification: "EMAIL_VERIFICATION",
  password_reset: "PASSWORD_RESET",
  payment_success: "PAYMENT_SUCCESS",
  payment_failed: "PAYMENT_FAILED",
  subscription_expiring: "SUBSCRIPTION_EXPIRING",
  invoice: "INVOICE",
  platform_announcement: "PLATFORM_ANNOUNCEMENT",
};

export interface DispatchNotificationParams {
  event: NotificationEventKey;
  email?: string | null;
  phone?: string | null;
  recipientName?: string;
  data?: Record<string, string | number | undefined>;
  whatsappText?: string;
  workspaceId?: string | null;
  userId?: string | null;
}

export interface DispatchNotificationResult {
  email: {
    attempted: boolean;
    sent: boolean;
    reason?: string;
  };
  whatsapp: {
    attempted: boolean;
    sent: boolean;
    reason?: string;
  };
}

function buildDefaultWhatsappText(
  event: NotificationEventKey,
  platformName: string,
  data: Record<string, string | number | undefined>
): string {
  switch (event) {
    case "payment_success":
      return `[${platformName}] Pembayaran ${data.orderId ?? ""} berhasil diverifikasi. Paket ${data.planName ?? "Premium"} kini aktif. Terima kasih!`;
    case "payment_failed":
      return `[${platformName}] Transaksi pembayaran ${data.orderId ?? ""} berstatus ${data.status ?? "GAGAL"}. Silakan cek halaman Billing di ${data.appUrl ?? "aplikasi"}.`;
    case "invoice":
      return `[${platformName}] Invoice ${data.invoiceNumber ?? ""} sebesar ${data.amountFormatted ?? "-"} telah lunas diterbitkan.`;
    case "subscription_expiring":
      return `[${platformName}] Pengingat: Paket ${data.planName ?? "Premium"} untuk "${data.workspaceName ?? "workspace"}" memasuki masa tenggang hingga ${data.graceEndDate ?? "-"}.`;
    case "registration":
      return `[${platformName}] Selamat datang! Akun Anda telah terdaftar. Mulai rencanakan pernikahan Anda di ${data.appUrl ?? "EverAfter"}.`;
    case "email_verification":
      return `[${platformName}] Tautan verifikasi akun Anda: ${data.verificationUrl ?? ""}`;
    case "password_reset":
      return `[${platformName}] Tautan pengaturan ulang kata sandi Anda: ${data.resetUrl ?? ""}`;
    case "platform_announcement":
      return `[${platformName}] ${data.subject ? `${data.subject}: ` : ""}${data.message ?? ""}`;
    default:
      return `[${platformName}] ${data.message ?? "Pemberitahuan akun EverAfter."}`;
  }
}

/**
 * Dispatches system notifications strictly according to Super Admin channel toggles
 * and active provider readiness. Never throws into business-critical transactions.
 */
export async function dispatchPlatformNotification(
  params: DispatchNotificationParams
): Promise<DispatchNotificationResult> {
  const result: DispatchNotificationResult = {
    email: { attempted: false, sent: false },
    whatsapp: { attempted: false, sent: false },
  };

  try {
    const [
      emailToggle,
      waToggle,
      emailCfg,
      waCfg,
      brand,
    ] = await Promise.all([
      getSettingBoolean(`notif_${params.event}_email`),
      getSettingBoolean(`notif_${params.event}_whatsapp`),
      getResolvedEmailConfig(),
      getResolvedWhatsAppConfig(),
      getPublicPlatformSettings(),
    ]);

    if (params.email) {
      if (!emailToggle) {
        result.email.reason = "Channel email dimatikan untuk peristiwa ini.";
      } else if (!emailCfg.enabled || !emailCfg.isConfigured) {
        result.email.reason = "Layanan Email/SMTP belum aktif atau belum dikonfigurasi.";
      } else {
        result.email.attempted = true;
        const emailRes = await sendPlatformEmail({
          to: params.email,
          event: EVENT_TO_EMAIL_TEMPLATE[params.event],
          recipientName: params.recipientName,
          data: { ...(params.data ?? {}), appUrl: brand.appUrl },
          workspaceId: params.workspaceId,
          userId: params.userId,
        });
        result.email.sent = emailRes.ok;
        if (!emailRes.ok) result.email.reason = emailRes.message;
      }
    }

    if (params.phone) {
      if (!waToggle) {
        result.whatsapp.reason = "Channel WhatsApp dimatikan untuk peristiwa ini.";
      } else if (!waCfg.enabled || !waCfg.isConfigured) {
        result.whatsapp.reason = "Layanan WhatsApp Cloud API belum aktif atau belum dikonfigurasi.";
      } else {
        result.whatsapp.attempted = true;
        const textBody =
          params.whatsappText ||
          buildDefaultWhatsappText(params.event, brand.platformName, {
            ...(params.data ?? {}),
            appUrl: brand.appUrl,
          });

        const waRes = await sendWhatsAppCloudMessage({
          toPhone: params.phone,
          eventType: `NOTIF_${params.event.toUpperCase()}`,
          textBody,
          workspaceId: params.workspaceId,
          userId: params.userId,
        });
        result.whatsapp.sent = waRes.ok;
        if (!waRes.ok) result.whatsapp.reason = waRes.message;
      }
    }
  } catch (err) {
    console.error("[NotificationDispatcher] Error:", err);
  }

  return result;
}
