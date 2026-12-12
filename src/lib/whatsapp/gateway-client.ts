import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/settings/crypto";
import { recordDeliveryLog } from "@/lib/settings/service";
import { normalizeWhatsAppPhone } from "@/lib/utils";
import {
  clearEncryptedAuthState,
  getWhatsAppGatewaySessionDir,
} from "./encrypted-auth-state";

export const PLATFORM_GATEWAY_ID = "platform-default";
export const WORKER_HEARTBEAT_TTL_MS = 45_000;

export interface GatewayStatusSummary {
  id: string;
  provider: string;
  status: string;
  desiredState: string;
  workerOnline: boolean;
  workerPid: number | null;
  workerHeartbeatAt: string | null;
  leaseActive: boolean;
  qrDataUrl: string | null;
  qrExpiresAt: string | null;
  qrRemainingSeconds: number;
  connectedPhone: string | null;
  connectedName: string | null;
  lastConnectedAt: string | null;
  lastDisconnectedAt: string | null;
  lastDisconnectReason: string | null;
  reconnectAttempts: number;
  queueStats: {
    pending: number;
    processing: number;
    sent24h: number;
    failed24h: number;
  };
  recentQueue: Array<{
    id: string;
    eventType: string;
    recipientPhone: string;
    isSensitive: boolean;
    status: string;
    attempts: number;
    maxAttempts: number;
    providerMessageId: string | null;
    errorMessage: string | null;
    sentAt: string | null;
    createdAt: string;
  }>;
}

export function isHeartbeatFresh(
  workerHeartbeatAt: Date | null | undefined,
  nowMs = Date.now()
): boolean {
  return Boolean(
    workerHeartbeatAt &&
      nowMs - workerHeartbeatAt.getTime() <= WORKER_HEARTBEAT_TTL_MS
  );
}

export async function ensureGatewaySessionRecord() {
  const existing = await prisma.whatsAppGatewaySession.findUnique({
    where: { id: PLATFORM_GATEWAY_ID },
  });
  if (existing) return existing;
  return prisma.whatsAppGatewaySession.create({
    data: {
      id: PLATFORM_GATEWAY_ID,
      provider: "BAILEYS_QR",
      status: "DISCONNECTED",
      desiredState: "DISCONNECTED",
    },
  });
}

export async function getGatewayStatusSummary(options?: {
  includeDecryptedQr?: boolean;
}): Promise<GatewayStatusSummary> {
  const row = await ensureGatewaySessionRecord();
  const nowMs = Date.now();
  const dayAgo = new Date(nowMs - 24 * 60 * 60 * 1000);

  const workerOnline = isHeartbeatFresh(row.workerHeartbeatAt, nowMs);
  const leaseActive = Boolean(
    row.leaseOwner && row.leaseExpiresAt && row.leaseExpiresAt.getTime() > nowMs
  );

  const qrExpired = Boolean(row.qrExpiresAt && row.qrExpiresAt.getTime() <= nowMs);
  const qrRemainingSeconds =
    row.qrExpiresAt && !qrExpired
      ? Math.max(0, Math.ceil((row.qrExpiresAt.getTime() - nowMs) / 1000))
      : 0;

  let qrDataUrl: string | null = null;
  if (
    options?.includeDecryptedQr &&
    row.status === "QR_READY" &&
    row.encryptedQr &&
    !qrExpired
  ) {
    try {
      qrDataUrl = decryptSecret(row.encryptedQr);
    } catch {
      qrDataUrl = null;
    }
  }

  const [pending, processing, sent24h, failed24h, recentRows] = await Promise.all([
    prisma.whatsAppOutboundQueue.count({ where: { status: "PENDING" } }),
    prisma.whatsAppOutboundQueue.count({ where: { status: "PROCESSING" } }),
    prisma.whatsAppOutboundQueue.count({
      where: { status: "SENT", createdAt: { gte: dayAgo } },
    }),
    prisma.whatsAppOutboundQueue.count({
      where: { status: "FAILED", createdAt: { gte: dayAgo } },
    }),
    prisma.whatsAppOutboundQueue.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        eventType: true,
        recipientPhone: true,
        isSensitive: true,
        status: true,
        attempts: true,
        maxAttempts: true,
        providerMessageId: true,
        errorMessage: true,
        sentAt: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    id: row.id,
    provider: row.provider,
    status: row.status === "QR_READY" && qrExpired ? "CONNECTING" : row.status,
    desiredState: row.desiredState,
    workerOnline,
    workerPid: row.workerPid,
    workerHeartbeatAt: row.workerHeartbeatAt
      ? row.workerHeartbeatAt.toISOString()
      : null,
    leaseActive,
    qrDataUrl,
    qrExpiresAt: row.qrExpiresAt ? row.qrExpiresAt.toISOString() : null,
    qrRemainingSeconds,
    connectedPhone: row.connectedPhone,
    connectedName: row.connectedName,
    lastConnectedAt: row.lastConnectedAt
      ? row.lastConnectedAt.toISOString()
      : null,
    lastDisconnectedAt: row.lastDisconnectedAt
      ? row.lastDisconnectedAt.toISOString()
      : null,
    lastDisconnectReason: row.lastDisconnectReason,
    reconnectAttempts: row.reconnectAttempts,
    queueStats: {
      pending,
      processing,
      sent24h,
      failed24h,
    },
    recentQueue: recentRows.map((item) => ({
      ...item,
      sentAt: item.sentAt ? item.sentAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}

export async function requestGatewayCommand(
  action: "CONNECT" | "RECONNECT" | "DISCONNECT"
): Promise<GatewayStatusSummary> {
  const current = await ensureGatewaySessionRecord();
  const nonce = crypto.randomBytes(8).toString("hex");

  if (action === "DISCONNECT") {
    const cancelReason = "Dibatalkan karena WhatsApp Gateway diputus oleh admin.";
    const pendingRows = await prisma.whatsAppOutboundQueue.findMany({
      where: { status: "PENDING" },
      select: { id: true, deliveryLogId: true },
    });
    if (pendingRows.length > 0) {
      await prisma.whatsAppOutboundQueue.updateMany({
        where: { id: { in: pendingRows.map((r) => r.id) }, status: "PENDING" },
        data: {
          status: "CANCELLED",
          encryptedPayload: "[CLEARED]",
          errorMessage: cancelReason,
        },
      });
      const logIds = pendingRows
        .map((r) => r.deliveryLogId)
        .filter((id): id is string => Boolean(id));
      if (logIds.length > 0) {
        await prisma.messageDeliveryLog.updateMany({
          where: { id: { in: logIds } },
          data: { status: "FAILED", errorMessage: cancelReason },
        });
      }
    }

    const workerOnline = isHeartbeatFresh(current.workerHeartbeatAt);
    if (workerOnline) {
      // Let active worker close/logout socket FIRST, then wipe encrypted session files
      await prisma.whatsAppGatewaySession.update({
        where: { id: PLATFORM_GATEWAY_ID },
        data: {
          desiredState: "DISCONNECTED",
          commandNonce: nonce,
          encryptedQr: null,
          qrExpiresAt: null,
        },
      });
    } else {
      await clearEncryptedAuthState(
        getWhatsAppGatewaySessionDir(PLATFORM_GATEWAY_ID)
      );
      await prisma.whatsAppGatewaySession.update({
        where: { id: PLATFORM_GATEWAY_ID },
        data: {
          desiredState: "DISCONNECTED",
          status: "DISCONNECTED",
          commandNonce: nonce,
          encryptedQr: null,
          qrExpiresAt: null,
          connectedPhone: null,
          connectedName: null,
          lastDisconnectedAt: new Date(),
          lastDisconnectReason: "Diputus oleh Super Admin.",
          reconnectAttempts: 0,
        },
      });
      await recordDeliveryLog({
        channel: "WHATSAPP",
        eventType: "CONNECTION_STATE",
        provider: "BAILEYS_QR",
        recipient: "GATEWAY",
        subject: "WhatsApp Gateway diputus & sesi terenkripsi dihapus",
        status: "DISCONNECTED",
      }).catch(() => {});
    }

    return getGatewayStatusSummary({ includeDecryptedQr: false });
  }

  if (action === "RECONNECT") {
    await prisma.whatsAppGatewaySession.update({
      where: { id: PLATFORM_GATEWAY_ID },
      data: {
        desiredState: "RECONNECT_REQUESTED",
        status: "CONNECTING",
        commandNonce: nonce,
        encryptedQr: null,
        qrExpiresAt: null,
        lastDisconnectReason: null,
        reconnectAttempts: 0,
      },
    });
    return getGatewayStatusSummary({ includeDecryptedQr: true });
  }

  await prisma.whatsAppGatewaySession.update({
    where: { id: PLATFORM_GATEWAY_ID },
    data: {
      desiredState: "CONNECTED",
      status: "CONNECTING",
      commandNonce: nonce,
      encryptedQr: null,
      qrExpiresAt: null,
      lastDisconnectReason: null,
      reconnectAttempts: 0,
    },
  });
  return getGatewayStatusSummary({ includeDecryptedQr: true });
}

/**
 * Requires BOTH gateway status === "CONNECTED" AND a fresh worker heartbeat so
 * an offline/crashed PM2 worker never silently accepts OTPs into a dead queue.
 */
export async function isBaileysGatewayConnected(): Promise<boolean> {
  const row = await prisma.whatsAppGatewaySession.findUnique({
    where: { id: PLATFORM_GATEWAY_ID },
    select: { status: true, workerHeartbeatAt: true },
  });
  return (
    row?.status === "CONNECTED" && isHeartbeatFresh(row.workerHeartbeatAt)
  );
}

export async function enqueueBaileysMessage(params: {
  toPhone: string;
  eventType: string;
  textBody: string;
  isSensitive?: boolean;
  expiresAt?: Date | null;
  otpChallengeId?: string | null;
  idempotencyKey?: string | null;
  maxAttempts?: number;
  workspaceId?: string | null;
  userId?: string | null;
  awaitDeliveryMs?: number;
}) {
  const normalizedPhone = normalizeWhatsAppPhone(params.toPhone);
  if (!normalizedPhone) {
    return {
      ok: false,
      status: "FAILED" as const,
      provider: "BAILEYS_QR",
      message: "Nomor WhatsApp penerima tidak valid.",
    };
  }

  if (params.expiresAt && params.expiresAt.getTime() <= Date.now()) {
    return {
      ok: false,
      skipped: true,
      status: "SKIPPED" as const,
      provider: "BAILEYS_QR",
      message: "Masa berlaku OTP telah habis sebelum dikirim.",
    };
  }

  const gateway = await ensureGatewaySessionRecord();
  const workerAlive = isHeartbeatFresh(gateway.workerHeartbeatAt);
  if (gateway.status !== "CONNECTED" || !workerAlive) {
    const msg =
      gateway.status !== "CONNECTED"
        ? "WhatsApp Gateway (Baileys) belum terhubung. Silakan hubungkan dan pindai QR di Konsol Super Admin."
        : "Worker WhatsApp Gateway sedang offline (heartbeat kedaluwarsa). Silakan periksa service PM2.";

    const log = await recordDeliveryLog({
      channel: "WHATSAPP",
      eventType: params.eventType,
      provider: "BAILEYS_QR",
      recipient: normalizedPhone,
      status: "SKIPPED",
      errorMessage: msg,
      workspaceId: params.workspaceId,
      userId: params.userId,
    }).catch(() => null);
    return {
      ok: false,
      skipped: true,
      status: "SKIPPED" as const,
      provider: "BAILEYS_QR",
      deliveryLogId: log?.id,
      message: msg,
    };
  }

  const idemKey = params.idempotencyKey?.trim() || null;
  if (idemKey) {
    const existing = await prisma.whatsAppOutboundQueue.findUnique({
      where: { idempotencyKey: idemKey },
      select: {
        id: true,
        status: true,
        providerMessageId: true,
        deliveryLogId: true,
        errorMessage: true,
      },
    });
    if (existing) {
      return {
        ok: existing.status === "SENT" || existing.status === "PENDING" || existing.status === "PROCESSING",
        queued: existing.status === "PENDING" || existing.status === "PROCESSING",
        status:
          existing.status === "SENT"
            ? ("SENT" as const)
            : existing.status === "FAILED" || existing.status === "CANCELLED"
              ? ("FAILED" as const)
              : ("QUEUED" as const),
        provider: "BAILEYS_QR",
        providerMessageId: existing.providerMessageId,
        deliveryLogId: existing.deliveryLogId ?? undefined,
        queueId: existing.id,
        message: existing.errorMessage || "Permintaan antrean sudah tercatat sebelumnya.",
      };
    }
  }

  // Encrypt message body before saving into DB queue; never log OTP content
  const encryptedPayload = encryptSecret(
    JSON.stringify({ textBody: params.textBody })
  );

  // Delivery log starts accurately as QUEUED (not SENT!) until worker confirms socket send
  const log = await recordDeliveryLog({
    channel: "WHATSAPP",
    eventType: params.eventType,
    provider: "BAILEYS_QR",
    recipient: normalizedPhone,
    subject: params.isSensitive
      ? "Antrean OTP WhatsApp (Baileys)"
      : "Antrean Pesan WhatsApp (Baileys)",
    status: "QUEUED",
    metadata: { queued: true },
    workspaceId: params.workspaceId,
    userId: params.userId,
  }).catch(() => null);

  // At-most-once (`maxAttempts = 1`) for sensitive OTPs to prevent duplicate OTP retries
  const maxAttempts = params.isSensitive
    ? 1
    : Math.min(Math.max(params.maxAttempts ?? 3, 1), 5);

  let queueItem;
  try {
    queueItem = await prisma.whatsAppOutboundQueue.create({
      data: {
        idempotencyKey: idemKey,
        eventType: params.eventType,
        recipientPhone: normalizedPhone,
        encryptedPayload,
        isSensitive: Boolean(params.isSensitive),
        otpChallengeId: params.otpChallengeId ?? null,
        expiresAt: params.expiresAt ?? null,
        maxAttempts,
        status: "PENDING",
        deliveryLogId: log?.id ?? null,
        workspaceId: params.workspaceId ?? null,
        userId: params.userId ?? null,
      },
    });
  } catch (err) {
    if (
      idemKey &&
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const existing = await prisma.whatsAppOutboundQueue.findUniqueOrThrow({
        where: { idempotencyKey: idemKey },
      });
      return {
        ok: true,
        queued: existing.status !== "SENT",
        status: existing.status === "SENT" ? ("SENT" as const) : ("QUEUED" as const),
        provider: "BAILEYS_QR",
        queueId: existing.id,
        deliveryLogId: existing.deliveryLogId ?? log?.id,
        message: "Pesan sudah berada di antrean.",
      };
    }
    throw err;
  }

  const waitMs = Math.min(Math.max(params.awaitDeliveryMs ?? 0, 0), 8_000);
  if (waitMs > 0) {
    const deadline = Date.now() + waitMs;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 150));
      const updated = await prisma.whatsAppOutboundQueue.findUnique({
        where: { id: queueItem.id },
        select: {
          status: true,
          providerMessageId: true,
          errorMessage: true,
        },
      });
      if (updated?.status === "SENT") {
        return {
          ok: true,
          status: "SENT" as const,
          provider: "BAILEYS_QR",
          providerMessageId: updated.providerMessageId,
          deliveryLogId: log?.id,
          queueId: queueItem.id,
          message: `Pesan WhatsApp berhasil dikirim ke ${normalizedPhone}.`,
        };
      }
      if (updated?.status === "FAILED" || updated?.status === "CANCELLED") {
        return {
          ok: false,
          status: "FAILED" as const,
          provider: "BAILEYS_QR",
          deliveryLogId: log?.id,
          queueId: queueItem.id,
          rawError: updated.errorMessage,
          message: `Gagal mengirim WhatsApp: ${updated.errorMessage || "Error antrean"}`,
        };
      }
    }
  }

  return {
    ok: true,
    queued: true,
    status: "QUEUED" as const,
    provider: "BAILEYS_QR",
    deliveryLogId: log?.id,
    queueId: queueItem.id,
    message: `Pesan WhatsApp masuk ke antrean pengiriman menuju ${normalizedPhone}.`,
  };
}
