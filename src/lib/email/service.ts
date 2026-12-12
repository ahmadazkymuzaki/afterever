import nodemailer from "nodemailer";
import { logSecurityEvent } from "@/lib/security-log";
import { sanitizeErrorText } from "@/lib/settings/crypto";
import {
  getAllResolvedSettings,
  getPublicPlatformSettings,
  recordDeliveryLog,
} from "@/lib/settings/service";
import { assertSafeOutboundUrl, assertSafeSmtpHost } from "@/lib/url-safety";
import {
  renderPlatformEmailTemplate,
  type EmailTemplateEvent,
} from "./templates";

export interface ResolvedEmailConfig {
  enabled: boolean;
  provider: "SMTP" | "RESEND";
  host: string;
  port: number;
  username: string;
  password: string;
  encryption: "STARTTLS" | "SSL_TLS" | "NONE";
  apiKey: string;
  apiBaseUrl: string;
  senderName: string;
  senderEmail: string;
  replyTo: string;
  isConfigured: boolean;
}

export interface EmailSendResult {
  ok: boolean;
  skipped?: boolean;
  status: "SENT" | "FAILED" | "SKIPPED";
  provider: string;
  messageId?: string | null;
  deliveryLogId?: string;
  message: string;
}

export interface EmailTransportMock {
  verify: (cfg: ResolvedEmailConfig) => Promise<void>;
  send: (params: {
    cfg: ResolvedEmailConfig;
    to: string;
    subject: string;
    html: string;
    text: string;
  }) => Promise<{ messageId?: string | null }>;
}

let customEmailTransport: EmailTransportMock | null = null;

/**
 * Allows automated tests to intercept SMTP/API email transport without a live mail server.
 */
export function setEmailTransportImpl(mock: EmailTransportMock | null) {
  customEmailTransport = mock;
}

export async function getResolvedEmailConfig(): Promise<ResolvedEmailConfig> {
  const all = await getAllResolvedSettings();
  const enabled = (all.email_enabled || "false").toLowerCase() === "true";
  const provider =
    (all.email_provider || "SMTP").toUpperCase() === "RESEND" ? "RESEND" : "SMTP";
  const host = (all.smtp_host || "").trim();
  const portNum = Number(all.smtp_port || "587");
  const port = Number.isFinite(portNum) && portNum > 0 ? portNum : 587;
  const username = (all.smtp_username || "").trim();
  const password = (all.smtp_password || "").trim();
  const encRaw = (all.smtp_encryption || "STARTTLS").toUpperCase();
  const encryption: ResolvedEmailConfig["encryption"] =
    encRaw === "SSL_TLS" ? "SSL_TLS" : encRaw === "NONE" ? "NONE" : "STARTTLS";
  const apiKey = (all.email_api_key || "").trim();
  const apiBaseUrl = (all.email_api_base_url || "https://api.resend.com").replace(
    /\/+$/,
    ""
  );
  const senderName = (all.email_sender_name || all.platform_name || "EverAfter").trim();
  const senderEmail = (all.email_sender_email || "no-reply@everafter.id").trim();
  const replyTo = (all.email_reply_to || all.support_email || senderEmail).trim();

  const isConfigured =
    provider === "RESEND"
      ? Boolean(apiKey && senderEmail)
      : Boolean(host && port > 0 && senderEmail);

  return {
    enabled,
    provider,
    host,
    port,
    username,
    password,
    encryption,
    apiKey,
    apiBaseUrl,
    senderName,
    senderEmail,
    replyTo,
    isConfigured,
  };
}

function createNodemailerTransporter(cfg: ResolvedEmailConfig) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.encryption === "SSL_TLS",
    requireTLS: cfg.encryption === "STARTTLS",
    ignoreTLS: cfg.encryption === "NONE",
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth:
      cfg.username || cfg.password
        ? { user: cfg.username, pass: cfg.password }
        : undefined,
  });
}

export async function testEmailConnection(): Promise<{
  ok: boolean;
  enabled: boolean;
  configured: boolean;
  provider: string;
  message: string;
}> {
  const cfg = await getResolvedEmailConfig();

  if (!cfg.isConfigured) {
    const message =
      cfg.provider === "RESEND"
        ? "API Key dan Sender Email wajib diisi untuk provider Email API."
        : "SMTP Host, SMTP Port, dan Sender Email wajib dikonfigurasi.";
    await recordDeliveryLog({
      channel: "EMAIL",
      eventType: "CONNECTION_TEST",
      provider: cfg.provider,
      recipient: cfg.host || cfg.provider,
      status: "DISCONNECTED",
      errorMessage: message,
      secretsToRedact: [cfg.password, cfg.apiKey],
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
    if (customEmailTransport) {
      await customEmailTransport.verify(cfg);
    } else if (cfg.provider === "SMTP") {
      await assertSafeSmtpHost(cfg.host, cfg.port).catch((ssrfErr) => {
        logSecurityEvent({
          level: "warn",
          category: "SSRF",
          event: "EMAIL_SMTP_OUTBOUND_BLOCKED",
          detail: { reason: ssrfErr instanceof Error ? ssrfErr.message : "blocked" },
        });
        throw ssrfErr;
      });
      const transporter = createNodemailerTransporter(cfg);
      await transporter.verify();
    } else {
      await assertSafeOutboundUrl(cfg.apiBaseUrl).catch((ssrfErr) => {
        logSecurityEvent({
          level: "warn",
          category: "SSRF",
          event: "EMAIL_API_OUTBOUND_BLOCKED",
          detail: { reason: ssrfErr instanceof Error ? ssrfErr.message : "blocked" },
        });
        throw ssrfErr;
      });
      const res = await fetch(`${cfg.apiBaseUrl}/domains`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          Accept: "application/json",
        },
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`Provider Email API mengembalikan HTTP ${res.status}.`);
      }
    }

    const message =
      cfg.provider === "SMTP"
        ? `Koneksi SMTP ke ${cfg.host}:${cfg.port} (${cfg.encryption}) berhasil diverifikasi.`
        : "Koneksi REST Email API berhasil diverifikasi.";

    await recordDeliveryLog({
      channel: "EMAIL",
      eventType: "CONNECTION_TEST",
      provider: cfg.provider,
      recipient: cfg.host || cfg.apiBaseUrl,
      status: "CONNECTED",
      secretsToRedact: [cfg.password, cfg.apiKey],
    }).catch(() => {});

    return {
      ok: true,
      enabled: cfg.enabled,
      configured: true,
      provider: cfg.provider,
      message,
    };
  } catch (err) {
    const safeMsg = sanitizeErrorText(err, [cfg.password, cfg.apiKey]);
    await recordDeliveryLog({
      channel: "EMAIL",
      eventType: "CONNECTION_TEST",
      provider: cfg.provider,
      recipient: cfg.host || cfg.apiBaseUrl,
      status: "DISCONNECTED",
      errorMessage: safeMsg,
      secretsToRedact: [cfg.password, cfg.apiKey],
    }).catch(() => {});

    return {
      ok: false,
      enabled: cfg.enabled,
      configured: cfg.isConfigured,
      provider: cfg.provider,
      message: `Uji koneksi email gagal: ${safeMsg}`,
    };
  }
}

export async function sendPlatformEmail(params: {
  to: string;
  event: EmailTemplateEvent;
  recipientName?: string;
  data?: Record<string, string | number | undefined>;
  workspaceId?: string | null;
  userId?: string | null;
  allowWhenDisabled?: boolean;
}): Promise<EmailSendResult> {
  const cfg = await getResolvedEmailConfig();

  if (!params.allowWhenDisabled && !cfg.enabled) {
    return {
      ok: false,
      skipped: true,
      status: "SKIPPED",
      provider: cfg.provider,
      message: "Layanan email sedang dinonaktifkan.",
    };
  }

  if (!cfg.isConfigured) {
    const msg = "Konfigurasi SMTP atau Email API belum lengkap.";
    const log = await recordDeliveryLog({
      channel: "EMAIL",
      eventType: params.event,
      provider: cfg.provider,
      recipient: params.to,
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

  const brand = await getPublicPlatformSettings();
  const rendered = renderPlatformEmailTemplate({
    event: params.event,
    brand: {
      platformName: brand.platformName,
      platformLogoUrl: brand.platformLogoUrl,
      supportEmail: brand.supportEmail,
      appUrl: brand.appUrl,
    },
    recipientName: params.recipientName,
    data: params.data ?? {},
  });

  try {
    let messageId: string | null = null;

    if (customEmailTransport) {
      const res = await customEmailTransport.send({
        cfg,
        to: params.to,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      messageId = res.messageId ?? null;
    } else if (cfg.provider === "SMTP") {
      await assertSafeSmtpHost(cfg.host, cfg.port).catch((ssrfErr) => {
        logSecurityEvent({
          level: "warn",
          category: "SSRF",
          event: "EMAIL_SMTP_OUTBOUND_BLOCKED",
          detail: { reason: ssrfErr instanceof Error ? ssrfErr.message : "blocked" },
        });
        throw ssrfErr;
      });
      const transporter = createNodemailerTransporter(cfg);
      const info = await transporter.sendMail({
        from: `"${cfg.senderName.replace(/"/g, "")}" <${cfg.senderEmail}>`,
        to: params.to,
        replyTo: cfg.replyTo || cfg.senderEmail,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      messageId = info.messageId ?? null;
    } else {
      await assertSafeOutboundUrl(cfg.apiBaseUrl).catch((ssrfErr) => {
        logSecurityEvent({
          level: "warn",
          category: "SSRF",
          event: "EMAIL_API_OUTBOUND_BLOCKED",
          detail: { reason: ssrfErr instanceof Error ? ssrfErr.message : "blocked" },
        });
        throw ssrfErr;
      });
      const res = await fetch(`${cfg.apiBaseUrl}/emails`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          from: `${cfg.senderName} <${cfg.senderEmail}>`,
          to: [params.to],
          reply_to: cfg.replyTo || cfg.senderEmail,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
      };
      if (!res.ok) {
        throw new Error(json.message || `Email API HTTP ${res.status}`);
      }
      messageId = json.id ?? null;
    }

    const loggedSubject =
      params.event === "OTP" ? "OTP Verification" : rendered.subject;

    const log = await recordDeliveryLog({
      channel: "EMAIL",
      eventType: params.event,
      provider: cfg.provider,
      recipient: params.to,
      subject: loggedSubject,
      status: "SENT",
      providerMessageId: messageId,
      workspaceId: params.workspaceId,
      userId: params.userId,
    }).catch(() => null);

    return {
      ok: true,
      status: "SENT",
      provider: cfg.provider,
      messageId,
      deliveryLogId: log?.id,
      message: `Email berhasil dikirim ke ${params.to}.`,
    };
  } catch (err) {
    const safeMsg = sanitizeErrorText(err, [cfg.password, cfg.apiKey], {
      redactOtpDigits: params.event === "OTP",
    });
    const loggedSubject =
      params.event === "OTP" ? "OTP Verification" : rendered.subject;
    const log = await recordDeliveryLog({
      channel: "EMAIL",
      eventType: params.event,
      provider: cfg.provider,
      recipient: params.to,
      subject: loggedSubject,
      status: "FAILED",
      errorMessage: safeMsg,
      secretsToRedact: [cfg.password, cfg.apiKey],
      workspaceId: params.workspaceId,
      userId: params.userId,
    }).catch(() => null);

    return {
      ok: false,
      status: "FAILED",
      provider: cfg.provider,
      deliveryLogId: log?.id,
      message: `Gagal mengirim email: ${safeMsg}`,
    };
  }
}
