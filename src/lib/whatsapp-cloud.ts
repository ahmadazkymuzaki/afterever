import { logSecurityEvent } from "@/lib/security-log";
import { sanitizeErrorText } from "@/lib/settings/crypto";
import { getAllResolvedSettings, recordDeliveryLog } from "@/lib/settings/service";
import { assertSafeOutboundUrl } from "@/lib/url-safety";
import { normalizeWhatsAppPhone } from "@/lib/utils";
import {
  enqueueBaileysMessage,
  getGatewayStatusSummary,
  isBaileysGatewayConnected,
} from "@/lib/whatsapp/gateway-client";

export type WhatsAppProviderType = "BAILEYS_QR" | "META_CLOUD_API";

export interface ResolvedWhatsAppConfig {
  enabled: boolean;
  provider: WhatsAppProviderType;
  apiBaseUrl: string;
  accessToken: string;
  phoneNumberId: string;
  businessAccountId: string;
  appSecret: string;
  webhookVerifyToken: string;
  otpUseTemplateApi: boolean;
  otpTemplateName: string;
  otpTemplateLanguage: string;
  otpMessageTemplate: string;
  isConfigured: boolean;
}

export interface WhatsAppSendResult {
  ok: boolean;
  skipped?: boolean;
  queued?: boolean;
  status: "QUEUED" | "SENT" | "FAILED" | "SKIPPED";
  provider: string;
  providerMessageId?: string | null;
  deliveryLogId?: string;
  queueId?: string;
  message: string;
  rawError?: string | null;
}

type FetchLike = typeof fetch;
let customWhatsAppFetchImpl: FetchLike | null = null;

/**
 * Allows automated tests to mock official Meta Cloud API HTTP requests.
 */
export function setWhatsAppFetchImpl(fn: FetchLike | null) {
  customWhatsAppFetchImpl = fn;
}

function getWaFetch(): FetchLike {
  return customWhatsAppFetchImpl ?? fetch;
}

export async function getResolvedWhatsAppConfig(): Promise<ResolvedWhatsAppConfig> {
  const all = await getAllResolvedSettings();
  const enabled = (all.whatsapp_enabled || "false").toLowerCase() === "true";
  const rawProvider = (all.whatsapp_provider || "BAILEYS_QR").toUpperCase();
  const provider: WhatsAppProviderType =
    rawProvider === "META_CLOUD_API" ? "META_CLOUD_API" : "BAILEYS_QR";

  const apiBaseUrl = (
    all.whatsapp_api_base_url || "https://graph.facebook.com/v20.0"
  ).replace(/\/+$/, "");
  const accessToken = (all.whatsapp_access_token || "").trim();
  const phoneNumberId = (all.whatsapp_phone_number_id || "").trim();
  const businessAccountId = (all.whatsapp_business_account_id || "").trim();
  const appSecret = (all.whatsapp_app_secret || "").trim();
  const webhookVerifyToken = (all.whatsapp_webhook_verify_token || "").trim();
  const otpUseTemplateApi =
    (all.whatsapp_otp_use_template_api || "true").toLowerCase() === "true";
  const otpTemplateName = (
    all.whatsapp_otp_template_name || "everafter_otp_verification"
  ).trim();
  const otpTemplateLanguage = (all.whatsapp_otp_template_language || "id").trim();
  const otpMessageTemplate =
    all.whatsapp_otp_message_template ||
    "Kode verifikasi {{platform_name}} Anda adalah {{code}}. Berlaku selama {{ttl_minutes}} menit.";

  const isConfigured =
    provider === "BAILEYS_QR"
      ? await isBaileysGatewayConnected()
      : Boolean(accessToken && phoneNumberId);

  return {
    enabled,
    provider,
    apiBaseUrl,
    accessToken,
    phoneNumberId,
    businessAccountId,
    appSecret,
    webhookVerifyToken,
    otpUseTemplateApi,
    otpTemplateName,
    otpTemplateLanguage,
    otpMessageTemplate,
    isConfigured,
  };
}

export async function testWhatsAppConnection(): Promise<{
  ok: boolean;
  enabled: boolean;
  configured: boolean;
  provider: string;
  displayPhoneNumber?: string | null;
  verifiedName?: string | null;
  message: string;
}> {
  const cfg = await getResolvedWhatsAppConfig();

  if (cfg.provider === "BAILEYS_QR") {
    const summary = await getGatewayStatusSummary({ includeDecryptedQr: false });
    const connected = summary.status === "CONNECTED";
    const ok = connected && summary.workerOnline;

    const message = ok
      ? `WhatsApp Gateway Baileys terhubung (${summary.connectedPhone || "nomor aktif"}) dan worker PM2 online.`
      : !summary.workerOnline
        ? `Status Gateway: ${summary.status}, namun worker PM2 offline. Jalankan worker everafter-wa-gateway terlebih dahulu.`
        : `WhatsApp Gateway Baileys berstatus ${summary.status}. Silakan scan QR Code pada panel WhatsApp Gateway.`;

    await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: "CONNECTION_TEST",
      provider: "BAILEYS_QR",
      recipient: summary.connectedPhone || "BAILEYS_GATEWAY",
      status: ok ? "CONNECTED" : "DISCONNECTED",
      errorMessage: ok ? null : message,
    }).catch(() => {});

    return {
      ok,
      enabled: cfg.enabled,
      configured: connected,
      provider: "BAILEYS_QR",
      displayPhoneNumber: summary.connectedPhone,
      verifiedName: summary.connectedName,
      message,
    };
  }

  if (!cfg.isConfigured) {
    const message =
      "Access Token dan Phone Number ID WhatsApp Business Cloud API belum dikonfigurasi.";
    await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: "CONNECTION_TEST",
      provider: cfg.provider,
      recipient: cfg.phoneNumberId || "PHONE_ID_EMPTY",
      status: "DISCONNECTED",
      errorMessage: message,
      secretsToRedact: [cfg.accessToken, cfg.appSecret, cfg.webhookVerifyToken],
    }).catch(() => {});

    return {
      ok: false,
      enabled: cfg.enabled,
      configured: false,
      provider: cfg.provider,
      message,
    };
  }

  try {
    if (!customWhatsAppFetchImpl) {
      await assertSafeOutboundUrl(cfg.apiBaseUrl).catch((ssrfErr) => {
        logSecurityEvent({
          level: "warn",
          category: "SSRF",
          event: "WHATSAPP_API_OUTBOUND_BLOCKED",
          detail: { reason: ssrfErr instanceof Error ? ssrfErr.message : "blocked" },
        });
        throw ssrfErr;
      });
    }
    const res = await getWaFetch()(
      `${cfg.apiBaseUrl}/${encodeURIComponent(cfg.phoneNumberId)}?fields=id,display_phone_number,verified_name`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          Accept: "application/json",
        },
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      }
    );

    const rawText = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      throw new Error(`Meta Graph API mengembalikan respons non-JSON (HTTP ${res.status}).`);
    }

    if (!res.ok) {
      const apiErr = (json.error as Record<string, unknown> | undefined)?.message;
      throw new Error(String(apiErr || `Meta Graph API HTTP ${res.status}`));
    }

    const displayPhone =
      typeof json.display_phone_number === "string"
        ? json.display_phone_number
        : null;
    const verifiedName =
      typeof json.verified_name === "string" ? json.verified_name : null;

    await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: "CONNECTION_TEST",
      provider: cfg.provider,
      recipient: displayPhone || cfg.phoneNumberId,
      status: "CONNECTED",
      metadata: { verifiedName, phoneNumberId: cfg.phoneNumberId },
      secretsToRedact: [cfg.accessToken, cfg.appSecret, cfg.webhookVerifyToken],
    }).catch(() => {});

    return {
      ok: true,
      enabled: cfg.enabled,
      configured: true,
      provider: cfg.provider,
      displayPhoneNumber: displayPhone,
      verifiedName,
      message: `Terhubung ke WhatsApp Business Cloud API${verifiedName ? ` (${verifiedName})` : ""}.`,
    };
  } catch (err) {
    const safeMsg = sanitizeErrorText(err, [
      cfg.accessToken,
      cfg.appSecret,
      cfg.webhookVerifyToken,
    ]);
    await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: "CONNECTION_TEST",
      provider: cfg.provider,
      recipient: cfg.phoneNumberId,
      status: "DISCONNECTED",
      errorMessage: safeMsg,
      secretsToRedact: [cfg.accessToken, cfg.appSecret, cfg.webhookVerifyToken],
    }).catch(() => {});

    return {
      ok: false,
      enabled: cfg.enabled,
      configured: true,
      provider: cfg.provider,
      message: `Uji koneksi WhatsApp gagal: ${safeMsg}`,
    };
  }
}

export async function sendWhatsAppCloudMessage(params: {
  toPhone: string;
  eventType: string;
  textBody?: string;
  template?: {
    name: string;
    languageCode: string;
    bodyParameters: string[];
  };
  isSensitive?: boolean;
  expiresAt?: Date | null;
  otpChallengeId?: string | null;
  idempotencyKey?: string | null;
  workspaceId?: string | null;
  userId?: string | null;
  allowWhenDisabled?: boolean;
  awaitDeliveryMs?: number;
}): Promise<WhatsAppSendResult> {
  const cfg = await getResolvedWhatsAppConfig();
  const normalizedPhone = normalizeWhatsAppPhone(params.toPhone);

  if (!normalizedPhone) {
    return {
      ok: false,
      status: "FAILED",
      provider: cfg.provider,
      message: "Nomor WhatsApp penerima tidak valid.",
    };
  }

  if (!params.allowWhenDisabled && !cfg.enabled) {
    return {
      ok: false,
      skipped: true,
      status: "SKIPPED",
      provider: cfg.provider,
      message: "Integrasi WhatsApp sedang dinonaktifkan.",
    };
  }

  if (cfg.provider === "BAILEYS_QR") {
    const renderedText =
      params.textBody ||
      (params.template
        ? `Kode verifikasi: ${params.template.bodyParameters.join(" ")}`
        : "");
    return enqueueBaileysMessage({
      toPhone: normalizedPhone,
      eventType: params.eventType,
      textBody: renderedText,
      isSensitive: params.isSensitive,
      expiresAt: params.expiresAt,
      otpChallengeId: params.otpChallengeId,
      idempotencyKey: params.idempotencyKey,
      workspaceId: params.workspaceId,
      userId: params.userId,
      awaitDeliveryMs: params.awaitDeliveryMs ?? 0,
    });
  }

  if (!cfg.isConfigured) {
    const msg =
      "Kredensial WhatsApp Business Platform Cloud API belum dikonfigurasi.";
    const log = await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: params.eventType,
      provider: cfg.provider,
      recipient: normalizedPhone,
      status: "SKIPPED",
      errorMessage: msg,
      workspaceId: params.workspaceId,
      userId: params.userId,
    }).catch(() => null);
    return {
      ok: false,
      skipped: true,
      status: "SKIPPED",
      provider: cfg.provider,
      deliveryLogId: log?.id,
      message: msg,
    };
  }

  const payload = params.template
    ? {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: normalizedPhone,
        type: "template",
        template: {
          name: params.template.name,
          language: { code: params.template.languageCode },
          components: [
            {
              type: "body",
              parameters: params.template.bodyParameters.map((text) => ({
                type: "text",
                text,
              })),
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: normalizedPhone,
        type: "text",
        text: { body: params.textBody || "" },
      };

  try {
    if (!customWhatsAppFetchImpl) {
      await assertSafeOutboundUrl(cfg.apiBaseUrl).catch((ssrfErr) => {
        logSecurityEvent({
          level: "warn",
          category: "SSRF",
          event: "WHATSAPP_API_OUTBOUND_BLOCKED",
          detail: { reason: ssrfErr instanceof Error ? ssrfErr.message : "blocked" },
        });
        throw ssrfErr;
      });
    }
    const res = await getWaFetch()(
      `${cfg.apiBaseUrl}/${encodeURIComponent(cfg.phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      }
    );

    const rawText = await res.text();
    let apiData: Record<string, unknown> = {};
    try {
      apiData = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      throw new Error(`Meta Graph API mengembalikan respons non-JSON (HTTP ${res.status}).`);
    }

    if (!res.ok) {
      const apiErrObj = apiData.error as Record<string, unknown> | undefined;
      const errDetail = apiErrObj?.message
        ? String(apiErrObj.message)
        : rawText.slice(0, 200);
      throw new Error(errDetail || `HTTP ${res.status}`);
    }

    const messagesArr = Array.isArray(apiData.messages)
      ? (apiData.messages as Array<{ id?: string }>)
      : [];
    const providerMessageId = messagesArr[0]?.id ?? null;

    const log = await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: params.eventType,
      provider: cfg.provider,
      recipient: normalizedPhone,
      subject: params.isSensitive
        ? "OTP Verification"
        : params.template
          ? `Template: ${params.template.name}`
          : "Text Message",
      status: "SENT",
      providerMessageId,
      workspaceId: params.workspaceId,
      userId: params.userId,
    }).catch(() => null);

    return {
      ok: true,
      status: "SENT",
      provider: cfg.provider,
      providerMessageId,
      deliveryLogId: log?.id,
      message: `Pesan WhatsApp berhasil dikirim ke ${normalizedPhone}.`,
    };
  } catch (err) {
    const safeMsg = sanitizeErrorText(err, [
      cfg.accessToken,
      cfg.appSecret,
      cfg.webhookVerifyToken,
      params.isSensitive ? params.textBody : undefined,
    ]);
    const log = await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: params.eventType,
      provider: cfg.provider,
      recipient: normalizedPhone,
      status: "FAILED",
      errorMessage: safeMsg,
      secretsToRedact: [
        cfg.accessToken,
        cfg.appSecret,
        cfg.webhookVerifyToken,
        params.isSensitive ? params.textBody : undefined,
      ],
      workspaceId: params.workspaceId,
      userId: params.userId,
    }).catch(() => null);

    return {
      ok: false,
      status: "FAILED",
      provider: cfg.provider,
      deliveryLogId: log?.id,
      rawError: safeMsg,
      message: `Gagal mengirim WhatsApp: ${safeMsg}`,
    };
  }
}
