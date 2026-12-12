import crypto from "crypto";
import {
  clearPlatformSettingsCache,
  getAllResolvedSettings,
  recordDeliveryLog,
} from "@/lib/settings/service";
import type {
  TripayCallbackVerificationResult,
  TripayChannel,
  TripayChannelListResult,
  TripayClosedPaymentRequest,
  TripayInstructionGroup,
  TripayMode,
  TripayTransactionData,
} from "./types";

type FetchLike = typeof fetch;

let customFetchImpl: FetchLike | null = null;

/**
 * Allows automated tests to intercept TriPay HTTP calls without live credentials.
 */
export function setTripayFetchImpl(fn: FetchLike | null) {
  customFetchImpl = fn;
  channelCache = null;
}

export function clearTripayChannelCache() {
  channelCache = null;
  clearPlatformSettingsCache();
}

function getFetch(): FetchLike {
  return customFetchImpl ?? fetch;
}

export class TripayApiError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "TripayApiError";
    this.status = status;
  }
}

export interface TripayConfig {
  enabled: boolean;
  mode: TripayMode;
  baseUrl: string;
  apiKey: string;
  privateKey: string;
  merchantCode: string;
  callbackUrl: string;
  returnUrl: string;
  isConfigured: boolean;
  hasApiKey: boolean;
}

export function getTripayConfig(): TripayConfig {
  const mode: TripayMode =
    process.env.TRIPAY_MODE?.toLowerCase() === "production"
      ? "production"
      : "sandbox";

  const baseUrl =
    mode === "production"
      ? "https://tripay.co.id/api"
      : "https://tripay.co.id/api-sandbox";

  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const apiKey = process.env.TRIPAY_API_KEY?.trim() || "";
  const privateKey = process.env.TRIPAY_PRIVATE_KEY?.trim() || "";
  const merchantCode = process.env.TRIPAY_MERCHANT_CODE?.trim() || "";
  const callbackUrl =
    process.env.TRIPAY_CALLBACK_URL?.trim() ||
    `${appUrl}/api/webhooks/payments/tripay`;
  const returnUrl =
    process.env.TRIPAY_RETURN_URL?.trim() || `${appUrl}/app/billing`;

  return {
    enabled: true,
    mode,
    baseUrl,
    apiKey,
    privateKey,
    merchantCode,
    callbackUrl,
    returnUrl,
    hasApiKey: Boolean(apiKey),
    isConfigured: Boolean(apiKey && privateKey && merchantCode),
  };
}

/**
 * Resolves live TriPay configuration from Centralized Platform Settings
 * (Database > .env Fallback > Default).
 */
export async function getResolvedTripayConfig(): Promise<TripayConfig> {
  const all = await getAllResolvedSettings();
  const enabled = (all.tripay_enabled || "true").toLowerCase() === "true";
  const mode: TripayMode =
    (all.tripay_mode || "sandbox").toLowerCase() === "production"
      ? "production"
      : "sandbox";
  const baseUrl =
    mode === "production"
      ? "https://tripay.co.id/api"
      : "https://tripay.co.id/api-sandbox";

  const appUrl = (all.app_url || "http://localhost:3000").replace(/\/+$/, "");
  const apiKey = (all.tripay_api_key || "").trim();
  const privateKey = (all.tripay_private_key || "").trim();
  const merchantCode = (all.tripay_merchant_code || "").trim();
  const callbackUrl =
    (all.tripay_callback_url || "").trim() ||
    `${appUrl}/api/webhooks/payments/tripay`;
  const returnUrl =
    (all.tripay_return_url || "").trim() || `${appUrl}/app/billing`;

  return {
    enabled,
    mode,
    baseUrl,
    apiKey,
    privateKey,
    merchantCode,
    callbackUrl,
    returnUrl,
    hasApiKey: Boolean(apiKey),
    isConfigured: Boolean(apiKey && privateKey && merchantCode),
  };
}

/**
 * Official TriPay Closed Payment signature:
 * HMAC-SHA256(merchantCode + merchantRef + amount, privateKey)
 */
export function createTripayClosedPaymentSignature(
  merchantCode: string,
  merchantRef: string,
  amountIdr: number,
  privateKey: string
): string {
  return crypto
    .createHmac("sha256", privateKey)
    .update(`${merchantCode}${merchantRef}${Math.round(amountIdr)}`)
    .digest("hex");
}

function parseFee(raw: unknown): { flat: number; percent: number } {
  const obj = (raw ?? {}) as Record<string, unknown>;
  return {
    flat: Number(obj.flat ?? 0) || 0,
    percent: Number(obj.percent ?? 0) || 0,
  };
}

function parseInstructions(raw: unknown): TripayInstructionGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((group) => {
      const g = (group ?? {}) as Record<string, unknown>;
      return {
        title: String(g.title ?? "Instruksi Pembayaran"),
        steps: Array.isArray(g.steps) ? g.steps.map((s) => String(s)) : [],
      };
    })
    .filter((g) => g.steps.length > 0);
}

let channelCache: {
  cacheKey: string;
  expiresAt: number;
  channels: TripayChannel[];
} | null = null;

const KNOWN_TRIPAY_STATUSES = new Set([
  "UNPAID",
  "PAID",
  "EXPIRED",
  "FAILED",
  "REFUND",
]);

const TRIPAY_HTTP_TIMEOUT_MS = 15_000;

async function tripayFetchJson<T extends Record<string, unknown>>(
  url: string,
  init: RequestInit
): Promise<{ status: number; ok: boolean; json: T }> {
  let res: Response;
  try {
    res = await getFetch()(url, {
      ...init,
      signal: AbortSignal.timeout(TRIPAY_HTTP_TIMEOUT_MS),
    });
  } catch (err) {
    const errName = err instanceof Error ? err.name : "";
    if (errName === "TimeoutError" || errName === "AbortError") {
      throw new TripayApiError(
        "Permintaan ke layanan pembayaran TriPay melebihi batas waktu. Silakan coba lagi.",
        504
      );
    }
    throw new TripayApiError(
      "Layanan pembayaran TriPay sedang tidak dapat dijangkau. Silakan coba beberapa saat lagi.",
      502
    );
  }

  let rawText = "";
  try {
    rawText = await res.text();
  } catch {
    throw new TripayApiError(
      "Gagal membaca respons dari layanan pembayaran TriPay.",
      502
    );
  }

  let parsed: T;
  try {
    parsed = JSON.parse(rawText) as T;
  } catch {
    throw new TripayApiError(
      "Layanan pembayaran TriPay mengembalikan respons tidak valid. Silakan coba lagi nanti.",
      502
    );
  }

  return { status: res.status, ok: res.ok, json: parsed };
}

/**
 * Fetches live active merchant payment channels from TriPay API.
 * Never hardcodes channel availability.
 */
export async function fetchTripayPaymentChannels(options?: {
  forceRefresh?: boolean;
}): Promise<TripayChannelListResult> {
  const cfg = await getResolvedTripayConfig();

  if (!cfg.enabled) {
    return {
      configured: false,
      mode: cfg.mode,
      channels: [],
      error: "Gateway pembayaran TriPay sedang dinonaktifkan oleh administrator.",
    };
  }

  if (!cfg.hasApiKey) {
    return {
      configured: false,
      mode: cfg.mode,
      channels: [],
      error:
        "Layanan pembayaran sedang dalam konfigurasi atau pemeliharaan. Silakan hubungi tim dukungan.",
    };
  }

  const keyHash = crypto.createHash("sha256").update(cfg.apiKey).digest("hex").slice(0, 12);
  const cacheKey = `${cfg.mode}:${keyHash}`;

  if (
    !options?.forceRefresh &&
    channelCache &&
    channelCache.cacheKey === cacheKey &&
    channelCache.expiresAt > Date.now()
  ) {
    return {
      configured: cfg.isConfigured,
      mode: cfg.mode,
      channels: channelCache.channels,
    };
  }

  try {
    const { ok, json } = await tripayFetchJson<{
      success?: boolean;
      message?: string;
      data?: Array<Record<string, unknown>>;
    }>(`${cfg.baseUrl}/merchant/payment-channel`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!ok || !json.success || !Array.isArray(json.data)) {
      return {
        configured: cfg.isConfigured,
        mode: cfg.mode,
        channels: [],
        error: json.message || "Gagal mengambil channel pembayaran dari TriPay API.",
      };
    }

    const activeChannels: TripayChannel[] = json.data
      .filter((item) => Boolean(item.active))
      .map((item) => ({
        code: String(item.code ?? "").trim(),
        name: String(item.name ?? "").trim(),
        group: String(item.group ?? "Lainnya").trim(),
        type: String(item.type ?? "direct").trim(),
        iconUrl: item.icon_url ? String(item.icon_url) : null,
        feeMerchant: parseFee(item.fee_merchant),
        feeCustomer: parseFee(item.fee_customer),
        totalFee: parseFee(item.total_fee),
        minimumAmount: Number(item.minimum_amount ?? 0) || 0,
        maximumAmount: Number(item.maximum_amount ?? 0) || 0,
        active: true,
      }))
      .filter((c) => c.code.length > 0);

    channelCache = {
      cacheKey,
      expiresAt: Date.now() + 5 * 60 * 1000,
      channels: activeChannels,
    };

    return {
      configured: cfg.isConfigured,
      mode: cfg.mode,
      channels: activeChannels,
    };
  } catch (err) {
    if (err instanceof TripayApiError) {
      return {
        configured: cfg.isConfigured,
        mode: cfg.mode,
        channels: [],
        error: err.message,
      };
    }
    return {
      configured: cfg.isConfigured,
      mode: cfg.mode,
      channels: [],
      error: "Tidak dapat menghubungi layanan pembayaran TriPay saat ini.",
    };
  }
}

function normalizeTripayTransactionData(
  data: Record<string, unknown>
): TripayTransactionData {
  const rawStatus = String(data.status ?? "").toUpperCase().trim();
  if (!KNOWN_TRIPAY_STATUSES.has(rawStatus)) {
    throw new TripayApiError(
      `Status transaksi dari TriPay tidak dikenal: "${rawStatus || "kosong"}".`,
      502
    );
  }
  const expiredSec = Number(data.expired_time ?? 0);
  const expiredAt =
    Number.isFinite(expiredSec) && expiredSec > 0
      ? new Date(expiredSec * 1000)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);

  const paidSec = Number(data.paid_at ?? 0);
  const paidAt =
    Number.isFinite(paidSec) && paidSec > 0 ? new Date(paidSec * 1000) : null;

  return {
    reference: String(data.reference ?? ""),
    merchantRef: String(data.merchant_ref ?? ""),
    paymentMethodCode: String(data.payment_method ?? ""),
    paymentName: String(data.payment_name ?? data.payment_method ?? ""),
    amount: Math.round(Number(data.amount ?? 0)),
    feeMerchant: Math.round(Number(data.fee_merchant ?? 0)),
    feeCustomer: Math.round(Number(data.fee_customer ?? 0)),
    totalFee: Math.round(Number(data.total_fee ?? 0)),
    amountReceived: Math.round(Number(data.amount_received ?? 0)),
    payCode: data.pay_code ? String(data.pay_code) : null,
    payUrl: data.pay_url ? String(data.pay_url) : null,
    checkoutUrl: data.checkout_url ? String(data.checkout_url) : null,
    qrString: data.qr_string ? String(data.qr_string) : null,
    qrUrl: data.qr_url ? String(data.qr_url) : null,
    status: rawStatus,
    expiredAt,
    paidAt,
    instructions: parseInstructions(data.instructions),
    rawData: data,
  };
}

/**
 * Creates a Closed Payment transaction via TriPay API:
 * POST /transaction/create
 */
export async function createTripayClosedPayment(
  req: TripayClosedPaymentRequest
): Promise<TripayTransactionData> {
  const cfg = await getResolvedTripayConfig();
  if (!cfg.enabled) {
    throw new TripayApiError(
      "Gateway pembayaran TriPay sedang dinonaktifkan oleh administrator.",
      503
    );
  }
  if (!cfg.isConfigured) {
    throw new TripayApiError(
      "Layanan pembayaran sedang dalam konfigurasi atau pemeliharaan. Silakan hubungi tim dukungan.",
      503
    );
  }

  const amount = Math.round(req.amountIdr);
  const expiredTime = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
  const signature = createTripayClosedPaymentSignature(
    cfg.merchantCode,
    req.merchantRef,
    amount,
    cfg.privateKey
  );

  const { status, ok, json } = await tripayFetchJson<{
    success?: boolean;
    message?: string;
    data?: Record<string, unknown>;
  }>(`${cfg.baseUrl}/transaction/create`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      method: req.channelCode,
      merchant_ref: req.merchantRef,
      amount,
      customer_name: req.customerName,
      customer_email: req.customerEmail,
      customer_phone: req.customerPhone || "081200000000",
      order_items: [
        {
          sku: req.planSku,
          name: req.planName.slice(0, 100),
          price: amount,
          quantity: 1,
        },
      ],
      callback_url: cfg.callbackUrl,
      return_url: cfg.returnUrl,
      expired_time: expiredTime,
      signature,
    }),
  });

  if (!ok || !json.success || !json.data) {
    throw new TripayApiError(
      json.message || "TriPay menolak pembuatan transaksi pembayaran.",
      status >= 400 && status < 500 ? 400 : 502
    );
  }

  return normalizeTripayTransactionData(json.data);
}

/**
 * Fetches live Closed Payment transaction status from TriPay API:
 * GET /transaction/detail?reference=...
 */
export async function getTripayTransactionDetail(
  reference: string
): Promise<TripayTransactionData> {
  const cfg = await getResolvedTripayConfig();
  if (!cfg.enabled) {
    throw new TripayApiError(
      "Gateway pembayaran TriPay sedang dinonaktifkan oleh administrator.",
      503
    );
  }
  if (!cfg.hasApiKey) {
    throw new TripayApiError(
      "Layanan pembayaran sedang dalam konfigurasi atau pemeliharaan. Silakan hubungi tim dukungan.",
      503
    );
  }

  const { status, ok, json } = await tripayFetchJson<{
    success?: boolean;
    message?: string;
    data?: Record<string, unknown>;
  }>(
    `${cfg.baseUrl}/transaction/detail?reference=${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  if (!ok || !json.success || !json.data) {
    throw new TripayApiError(
      json.message || "Gagal mengambil detail transaksi dari TriPay.",
      status === 404 ? 404 : 502
    );
  }

  return normalizeTripayTransactionData(json.data);
}

/**
 * Verifies official TriPay Callback / IPN request:
 * - X-Callback-Event must be "payment_status"
 * - X-Callback-Signature must equal HMAC-SHA256(rawBody, TRIPAY_PRIVATE_KEY)
 * - Validates is_closed_payment (if provided) and merchant_code (if provided)
 */
export function verifyTripayCallback(
  headers: Headers,
  rawBody: string,
  payload: Record<string, unknown>,
  resolvedConfig?: TripayConfig
): TripayCallbackVerificationResult {
  const cfg = resolvedConfig ?? getTripayConfig();
  const callbackEvent = (headers.get("x-callback-event") ?? "").trim();
  const sigHeader = (headers.get("x-callback-signature") ?? "").trim().toLowerCase();

  const merchantRef =
    typeof payload.merchant_ref === "string" && payload.merchant_ref.trim()
      ? payload.merchant_ref.trim()
      : null;
  const reference =
    typeof payload.reference === "string" && payload.reference.trim()
      ? payload.reference.trim()
      : null;
  const rawStatus =
    typeof payload.status === "string"
      ? payload.status.trim().toUpperCase()
      : "";

  const knownStatus = KNOWN_TRIPAY_STATUSES.has(rawStatus);
  let status: TripayCallbackVerificationResult["status"] = "PENDING";
  if (rawStatus === "PAID") status = "PAID";
  else if (rawStatus === "EXPIRED") status = "EXPIRED";
  else if (rawStatus === "FAILED") status = "FAILED";
  else if (rawStatus === "REFUND") status = "REFUND";

  const eventKey = `tripay:${merchantRef ?? "unknown"}:${rawStatus || "UNKNOWN"}:${reference ?? "ref"}`;

  if (!cfg.privateKey) {
    return {
      valid: false,
      signatureValid: false,
      httpStatus: 503,
      eventKey,
      event: callbackEvent,
      merchantRef,
      reference,
      channelCode: null,
      channelName: null,
      status,
      reason: "Konfigurasi signature callback belum tersedia pada server.",
    };
  }

  if (callbackEvent !== "payment_status") {
    return {
      valid: false,
      signatureValid: false,
      httpStatus: 403,
      eventKey,
      event: callbackEvent,
      merchantRef,
      reference,
      channelCode: null,
      channelName: null,
      status,
      reason: `Event callback TriPay tidak valid: "${callbackEvent || "kosong"}".`,
    };
  }

  const expectedSig = crypto
    .createHmac("sha256", cfg.privateKey)
    .update(rawBody)
    .digest("hex")
    .toLowerCase();

  const sigBuf = Buffer.from(sigHeader, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const sigMatch =
    sigBuf.length > 0 &&
    sigBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(sigBuf, expectedBuf);

  if (!sigMatch) {
    return {
      valid: false,
      signatureValid: false,
      httpStatus: 401,
      eventKey,
      event: callbackEvent,
      merchantRef,
      reference,
      channelCode: null,
      channelName: null,
      status,
      reason: "Signature HMAC-SHA256 X-Callback-Signature TriPay tidak valid.",
    };
  }

  if (!knownStatus) {
    return {
      valid: false,
      signatureValid: true,
      httpStatus: 400,
      eventKey,
      event: callbackEvent,
      merchantRef,
      reference,
      channelCode: null,
      channelName: null,
      status,
      reason: `Status callback TriPay tidak dikenal: "${rawStatus || "kosong"}".`,
    };
  }

  if (
    payload.is_closed_payment !== undefined &&
    Number(payload.is_closed_payment) !== 1 &&
    payload.is_closed_payment !== true
  ) {
    return {
      valid: false,
      signatureValid: true,
      httpStatus: 400,
      eventKey,
      event: callbackEvent,
      merchantRef,
      reference,
      channelCode: null,
      channelName: null,
      status,
      reason: "Callback bukan transaksi Closed Payment.",
    };
  }

  if (
    typeof payload.merchant_code === "string" &&
    cfg.merchantCode &&
    payload.merchant_code.trim() !== cfg.merchantCode
  ) {
    return {
      valid: false,
      signatureValid: true,
      httpStatus: 403,
      eventKey,
      event: callbackEvent,
      merchantRef,
      reference,
      channelCode: null,
      channelName: null,
      status,
      reason: "Identitas merchant_code callback tidak sesuai dengan merchant server.",
    };
  }

  return {
    valid: true,
    signatureValid: true,
    httpStatus: 200,
    eventKey,
    event: callbackEvent,
    merchantRef,
    reference,
    channelCode:
      typeof payload.payment_method_code === "string"
        ? payload.payment_method_code
        : null,
    channelName:
      typeof payload.payment_method === "string" ? payload.payment_method : null,
    status,
    totalAmount:
      payload.total_amount !== undefined
        ? Math.round(Number(payload.total_amount))
        : undefined,
    amount:
      payload.amount !== undefined ? Math.round(Number(payload.amount)) : undefined,
    feeMerchant:
      payload.fee_merchant !== undefined
        ? Math.round(Number(payload.fee_merchant))
        : undefined,
    feeCustomer:
      payload.fee_customer !== undefined
        ? Math.round(Number(payload.fee_customer))
        : undefined,
    totalFee:
      payload.total_fee !== undefined
        ? Math.round(Number(payload.total_fee))
        : undefined,
    amountReceived:
      payload.amount_received !== undefined
        ? Math.round(Number(payload.amount_received))
        : undefined,
    paidAtUnix:
      payload.paid_at !== undefined && payload.paid_at !== null
        ? Number(payload.paid_at)
        : null,
  };
}

const SENSITIVE_KEYS = new Set([
  "api_key",
  "private_key",
  "signature",
  "secret",
  "token",
  "customer_phone",
  "customer_email",
]);

export function sanitizeCallbackPayload(rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody) as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parsed)) {
      sanitized[k] = SENSITIVE_KEYS.has(k.toLowerCase()) ? "[REDACTED]" : v;
    }
    return JSON.stringify(sanitized).slice(0, 8000);
  } catch {
    return "[UNPARSEABLE_CALLBACK_PAYLOAD]";
  }
}

/**
 * Tests TriPay API connectivity from the Super Admin panel and logs a sanitized result.
 */
export async function testTripayConnection() {
  const cfg = await getResolvedTripayConfig();
  clearTripayChannelCache();
  const res = await fetchTripayPaymentChannels({ forceRefresh: true });
  const ok = Boolean(cfg.enabled && cfg.isConfigured && !res.error);

  const message = ok
    ? `Terhubung ke TriPay (${cfg.mode.toUpperCase()}). Ditemukan ${res.channels.length} channel pembayaran aktif.`
    : res.error ||
      (!cfg.isConfigured
        ? "Kredensial TriPay (API Key, Private Key, Merchant Code) belum lengkap."
        : "Gagal terhubung ke API TriPay.");

  await recordDeliveryLog({
    channel: "TRIPAY",
    eventType: "CONNECTION_TEST",
    provider: `TRIPAY_${cfg.mode.toUpperCase()}`,
    recipient: cfg.merchantCode || "MERCHANT",
    status: ok ? "CONNECTED" : "DISCONNECTED",
    errorMessage: ok ? null : message,
    secretsToRedact: [cfg.apiKey, cfg.privateKey],
    metadata: {
      mode: cfg.mode,
      enabled: cfg.enabled,
      channelCount: res.channels.length,
    },
  }).catch(() => {});

  return {
    ok,
    enabled: cfg.enabled,
    mode: cfg.mode,
    configured: cfg.isConfigured,
    channelCount: res.channels.length,
    channels: res.channels,
    message,
  };
}
