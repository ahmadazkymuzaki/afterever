import crypto from "crypto";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import {
  decryptSecret,
  encryptSecret,
  sanitizeErrorText,
  SecretCryptoError,
} from "@/lib/settings/crypto";
import { recordDeliveryLog } from "@/lib/settings/service";
import { normalizeWhatsAppPhone } from "@/lib/utils";
import {
  clearEncryptedAuthState,
  flushPendingAuthWrites,
  getWhatsAppGatewaySessionDir,
  hasStoredEncryptedSession,
  SessionDecryptionError,
  useEncryptedFileAuthState,
  type EncryptedAuthStateDeps,
} from "./encrypted-auth-state";
import {
  acquireExclusiveFileLock,
  getGatewayLockFilePath,
  refreshExclusiveFileLock,
  releaseExclusiveFileLock,
} from "./worker-lock";

export const PLATFORM_GATEWAY_ID = "platform-default";
export const QR_TTL_SECONDS = 45;
export const HEARTBEAT_INTERVAL_MS = 15_000;
export const WORKER_HEARTBEAT_TTL_MS = 45_000;
export const LEASE_TTL_MS = 45_000;
export const MAX_RECONNECT_ATTEMPTS = 10;
export const MAX_RECONNECT_BACKOFF_MS = 60_000;
export const PROCESSING_STALE_MS = 60_000;
export const CONNECTION_REPLACED_CODE = 440;

export interface GatewayConnectionUpdate {
  connection?: "open" | "connecting" | "close";
  qr?: string;
  lastDisconnect?: {
    error?: unknown;
    date?: Date;
  };
}

export interface GatewaySocket {
  user?: {
    id?: string;
    name?: string;
  };
  ev: {
    on(event: "creds.update", listener: () => void | Promise<void>): void;
    on(
      event: "connection.update",
      listener: (update: GatewayConnectionUpdate) => void | Promise<void>
    ): void;
    removeAllListeners?: (event: string) => void;
  };
  sendMessage(
    jid: string,
    content: { text: string }
  ): Promise<{ key?: { id?: string | null } } | undefined>;
  logout?: () => Promise<void>;
  end?: (err?: Error) => void;
}

export type GatewaySocketFactory = (params: {
  auth: {
    creds: unknown;
    keys: unknown;
  };
}) => Promise<GatewaySocket> | GatewaySocket;

export interface BaileysGatewayEngineOptions {
  sessionId?: string;
  sessionDir?: string;
  lockFilePath?: string;
  instanceId?: string;
  qrTtlSeconds?: number;
  leaseTtlMs?: number;
  maxReconnectAttempts?: number;
  processingStaleMs?: number;
  authDeps: EncryptedAuthStateDeps;
  socketFactory: GatewaySocketFactory;
  loggedOutStatusCode?: number;
  restartRequiredStatusCode?: number;
  minMessageIntervalMs?: number;
  dbWriteHook?: (stage: "confirm_sent", queueId: string) => Promise<void> | void;
}

interface PendingSentReconciliation {
  queueId: string;
  providerMessageId: string | null;
  attempts: number;
  sentAt: Date;
  deliveryLogId: string | null;
}

function extractPhoneFromJid(jid: string | undefined): string | null {
  if (!jid) return null;
  const rawUser = jid.split("@")[0]?.split(":")[0] ?? "";
  return normalizeWhatsAppPhone(rawUser) || rawUser || null;
}

function extractDisconnectStatusCode(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const maybeBoom = err as { output?: { statusCode?: number }; statusCode?: number };
  if (typeof maybeBoom.output?.statusCode === "number") {
    return maybeBoom.output.statusCode;
  }
  if (typeof maybeBoom.statusCode === "number") {
    return maybeBoom.statusCode;
  }
  return undefined;
}

function computeBackoffWithJitterMs(
  attempt: number,
  isRestartRequired: boolean
): number {
  if (isRestartRequired) {
    return 600 + crypto.randomInt(0, 300);
  }
  const exp = Math.min(attempt - 1, 5);
  const base = Math.min(MAX_RECONNECT_BACKOFF_MS, 2_000 * Math.pow(2, exp));
  const jitterRange = Math.max(1, Math.floor(base * 0.2));
  const jitter = crypto.randomInt(-jitterRange, jitterRange + 1);
  return Math.min(MAX_RECONNECT_BACKOFF_MS, Math.max(1_000, base + jitter));
}

export class BaileysGatewayEngine {
  private readonly sessionId: string;
  private readonly sessionDir: string;
  private readonly lockFilePath: string;
  private readonly instanceId: string;
  private readonly qrTtlSeconds: number;
  private readonly leaseTtlMs: number;
  private readonly maxReconnectAttempts: number;
  private readonly processingStaleMs: number;
  private readonly authDeps: EncryptedAuthStateDeps;
  private readonly socketFactory: GatewaySocketFactory;
  private readonly loggedOutStatusCode: number;
  private readonly restartRequiredStatusCode: number;
  private readonly minMessageIntervalMs: number;
  private readonly dbWriteHook?: (
    stage: "confirm_sent",
    queueId: string
  ) => Promise<void> | void;

  private activeSocket: GatewaySocket | null = null;
  private isConnected = false;
  private isConnecting = false;
  private manualClosing = false;
  private lockAcquired = false;
  private stopped = false;
  private lastNonOtpSentAt = 0;

  private heartbeatTimer: NodeJS.Timeout | null = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private queueTimer: NodeJS.Timeout | null = null;
  private maintenanceTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;

  private queueBusy = false;
  private commandBusy = false;
  private lifecycleChain: Promise<unknown> = Promise.resolve();
  private pendingSentReconciliations = new Map<string, PendingSentReconciliation>();

  constructor(options: BaileysGatewayEngineOptions) {
    this.sessionId = options.sessionId ?? PLATFORM_GATEWAY_ID;
    this.sessionDir =
      options.sessionDir ?? getWhatsAppGatewaySessionDir(this.sessionId);
    this.lockFilePath =
      options.lockFilePath ?? getGatewayLockFilePath(this.sessionId);
    this.instanceId =
      options.instanceId ??
      `worker-${process.pid}-${crypto.randomBytes(4).toString("hex")}`;
    this.qrTtlSeconds = options.qrTtlSeconds ?? QR_TTL_SECONDS;
    this.leaseTtlMs = options.leaseTtlMs ?? LEASE_TTL_MS;
    this.maxReconnectAttempts =
      options.maxReconnectAttempts ?? MAX_RECONNECT_ATTEMPTS;
    this.processingStaleMs = options.processingStaleMs ?? PROCESSING_STALE_MS;
    this.authDeps = options.authDeps;
    this.socketFactory = options.socketFactory;
    this.loggedOutStatusCode = options.loggedOutStatusCode ?? 401;
    this.restartRequiredStatusCode = options.restartRequiredStatusCode ?? 515;
    this.minMessageIntervalMs = options.minMessageIntervalMs ?? 800;
    this.dbWriteHook = options.dbWriteHook;
  }

  hasSingletonLock(): boolean {
    return this.lockAcquired;
  }

  private withLifecycleLock<T>(task: () => Promise<T>): Promise<T> {
    const next = this.lifecycleChain.catch(() => {}).then(task);
    this.lifecycleChain = next.catch(() => {});
    return next;
  }

  private cleanupSocket(sock: GatewaySocket | null, err?: Error) {
    if (!sock) return;
    try {
      sock.ev.removeAllListeners?.("creds.update");
      sock.ev.removeAllListeners?.("connection.update");
    } catch {
      // ignore cleanup failures
    }
    try {
      sock.end?.(err);
    } catch {
      // ignore end failures
    }
  }

  async ensureSessionRow() {
    const existing = await prisma.whatsAppGatewaySession.findUnique({
      where: { id: this.sessionId },
    });
    if (existing) return existing;

    return prisma.whatsAppGatewaySession.create({
      data: {
        id: this.sessionId,
        provider: "BAILEYS_QR",
        status: "DISCONNECTED",
        desiredState: "DISCONNECTED",
      },
    });
  }

  /**
   * Acquires both exclusive OS file lock and atomic DB lease so only ONE worker
   * can ever hold the active platform-default Baileys connection.
   */
  async acquireSingletonLock(): Promise<boolean> {
    const gotFileLock = await acquireExclusiveFileLock(
      this.lockFilePath,
      this.instanceId,
      this.leaseTtlMs
    );
    if (!gotFileLock) {
      this.lockAcquired = false;
      return false;
    }

    await this.ensureSessionRow();
    const now = new Date();
    const leaseUntil = new Date(now.getTime() + this.leaseTtlMs);

    const updated = await prisma.whatsAppGatewaySession.updateMany({
      where: {
        id: this.sessionId,
        OR: [
          { leaseOwner: null },
          { leaseOwner: this.instanceId },
          { leaseExpiresAt: null },
          { leaseExpiresAt: { lt: now } },
        ],
      },
      data: {
        leaseOwner: this.instanceId,
        leaseExpiresAt: leaseUntil,
        workerHeartbeatAt: now,
        workerPid: process.pid,
      },
    });

    if (updated.count === 0) {
      await releaseExclusiveFileLock(this.lockFilePath, this.instanceId);
      this.lockAcquired = false;
      return false;
    }

    this.lockAcquired = true;
    return true;
  }

  async updateHeartbeat(): Promise<boolean> {
    if (!this.lockAcquired) return false;
    const fileOk = await refreshExclusiveFileLock(
      this.lockFilePath,
      this.instanceId
    );
    const now = new Date();
    const leaseUntil = new Date(now.getTime() + this.leaseTtlMs);

    const res = await prisma.whatsAppGatewaySession.updateMany({
      where: {
        id: this.sessionId,
        leaseOwner: this.instanceId,
      },
      data: {
        leaseExpiresAt: leaseUntil,
        workerHeartbeatAt: now,
        workerPid: process.pid,
      },
    });

    if (!fileOk || res.count === 0) {
      // Lost singleton lease to another process; close local socket cleanly without wiping session
      this.lockAcquired = false;
      this.clearReconnectTimer();
      this.manualClosing = true;
      const sock = this.activeSocket;
      this.activeSocket = null;
      this.isConnected = false;
      this.isConnecting = false;
      this.cleanupSocket(sock, new Error("Lost singleton lease"));
      return false;
    }

    return true;
  }

  async releaseSingletonLock(): Promise<void> {
    if (!this.lockAcquired) return;
    this.lockAcquired = false;
    await prisma.whatsAppGatewaySession
      .updateMany({
        where: { id: this.sessionId, leaseOwner: this.instanceId },
        data: { leaseOwner: null, leaseExpiresAt: null },
      })
      .catch(() => {});
    await releaseExclusiveFileLock(this.lockFilePath, this.instanceId);
  }

  async start(): Promise<boolean> {
    this.stopped = false;
    const gotLock = await this.acquireSingletonLock();
    if (!gotLock) {
      return false;
    }

    const session = await this.ensureSessionRow();
    await this.recoverStaleProcessingQueue();
    await this.pruneOldRecords().catch(() => {});

    // Auto-resume active encrypted session across PM2 restart without re-scanning QR
    const hasSessionFiles = await hasStoredEncryptedSession(this.sessionDir);
    if (
      session.desiredState === "CONNECTED" ||
      (hasSessionFiles &&
        session.desiredState !== "DISCONNECTED" &&
        session.status !== "ERROR")
    ) {
      await prisma.whatsAppGatewaySession.update({
        where: { id: this.sessionId },
        data: { desiredState: "CONNECTED" },
      });
      await this.connect();
    }

    this.heartbeatTimer = setInterval(() => {
      void this.updateHeartbeat().catch(() => {});
    }, HEARTBEAT_INTERVAL_MS);

    this.pollTimer = setInterval(() => {
      void this.syncTick().catch(() => {});
    }, 2_000);

    const scheduleQueueLoop = (delayMs: number) => {
      if (this.stopped) return;
      this.queueTimer = setTimeout(async () => {
        if (this.stopped) return;
        const count = await this.processQueueBatch().catch(() => 0);
        scheduleQueueLoop(count > 0 ? 500 : 1_500);
      }, delayMs);
    };
    scheduleQueueLoop(750);

    this.maintenanceTimer = setInterval(() => {
      void this.recoverStaleProcessingQueue().catch(() => {});
      void this.pruneOldRecords().catch(() => {});
    }, 6 * 60 * 60 * 1000);

    return true;
  }

  async stop() {
    this.stopped = true;
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.queueTimer) clearTimeout(this.queueTimer);
    if (this.maintenanceTimer) clearInterval(this.maintenanceTimer);
    this.clearReconnectTimer();
    this.heartbeatTimer = null;
    this.pollTimer = null;
    this.queueTimer = null;
    this.maintenanceTimer = null;

    await this.withLifecycleLock(async () => {
      this.manualClosing = true;
      const sock = this.activeSocket;
      this.activeSocket = null;
      this.isConnected = false;
      this.isConnecting = false;
      this.cleanupSocket(sock, new Error("Worker shutting down"));
      await flushPendingAuthWrites();
      await this.reconcilePendingSentConfirmations().catch(() => {});
      await this.releaseSingletonLock();
    });
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  async connect() {
    return this.withLifecycleLock(() => this.connectInner());
  }

  private async connectInner() {
    if (this.stopped || !this.lockAcquired) return;
    if (this.isConnecting || this.isConnected || this.activeSocket) return;
    this.clearReconnectTimer();
    this.isConnecting = true;
    this.manualClosing = false;

    try {
      await this.ensureSessionRow();
      await prisma.whatsAppGatewaySession.update({
        where: { id: this.sessionId },
        data: {
          status: "CONNECTING",
          encryptedQr: null,
          qrExpiresAt: null,
        },
      });

      const { state, saveCreds } = await useEncryptedFileAuthState(
        this.sessionDir,
        this.authDeps
      );

      if (this.activeSocket) {
        this.cleanupSocket(this.activeSocket);
        this.activeSocket = null;
      }

      const sock = await this.socketFactory({ auth: state });
      this.activeSocket = sock;
      this.isConnected = false;

      sock.ev.on("creds.update", async () => {
        if (this.activeSocket !== sock) return;
        await saveCreds().catch(() => {});
      });

      sock.ev.on("connection.update", async (update) => {
        if (this.activeSocket !== sock) return;
        await this.handleConnectionUpdate(sock, update);
      });
    } catch (err) {
      this.isConnecting = false;
      this.isConnected = false;
      const isFatalSessionErr =
        err instanceof SessionDecryptionError || err instanceof SecretCryptoError;
      const safeErr = sanitizeErrorText(err);

      await prisma.whatsAppGatewaySession.update({
        where: { id: this.sessionId },
        data: {
          status: "ERROR",
          desiredState: "DISCONNECTED",
          lastDisconnectReason: isFatalSessionErr
            ? `${safeErr} (Sesi tidak ditimpa; periksa master key atau lakukan Disconnect & scan ulang.)`
            : safeErr,
        },
      });
    }
  }

  private async cancelPendingOutboundQueue(reason: string) {
    const pendingRows = await prisma.whatsAppOutboundQueue.findMany({
      where: { status: "PENDING" },
      select: { id: true, deliveryLogId: true },
    });
    if (pendingRows.length === 0) return;

    await prisma.whatsAppOutboundQueue.updateMany({
      where: { id: { in: pendingRows.map((r) => r.id) }, status: "PENDING" },
      data: {
        status: "CANCELLED",
        encryptedPayload: "[CLEARED]",
        errorMessage: reason,
      },
    });

    const logIds = pendingRows
      .map((r) => r.deliveryLogId)
      .filter((id): id is string => Boolean(id));
    if (logIds.length > 0) {
      await prisma.messageDeliveryLog.updateMany({
        where: { id: { in: logIds } },
        data: {
          status: "FAILED",
          errorMessage: reason,
        },
      });
    }
  }

  private async handleConnectionUpdate(
    sock: GatewaySocket,
    update: GatewayConnectionUpdate
  ) {
    if (update.qr) {
      // Never log raw QR strings or base64 QR images!
      const qrDataUrl = await QRCode.toDataURL(update.qr, {
        width: 280,
        margin: 2,
      });
      const encryptedQr = encryptSecret(qrDataUrl);
      const qrExpiresAt = new Date(Date.now() + this.qrTtlSeconds * 1000);
      this.isConnecting = false;
      this.isConnected = false;

      await prisma.whatsAppGatewaySession.update({
        where: { id: this.sessionId },
        data: {
          status: "QR_READY",
          encryptedQr,
          qrExpiresAt,
        },
      });
    }

    if (update.connection === "open") {
      this.isConnecting = false;
      this.isConnected = true;
      const connectedPhone = extractPhoneFromJid(sock.user?.id);
      const connectedName = sock.user?.name?.trim() || null;

      await prisma.whatsAppGatewaySession.update({
        where: { id: this.sessionId },
        data: {
          status: "CONNECTED",
          desiredState: "CONNECTED",
          encryptedQr: null,
          qrExpiresAt: null,
          connectedPhone,
          connectedName,
          lastConnectedAt: new Date(),
          lastDisconnectReason: null,
          reconnectAttempts: 0,
        },
      });

      await recordDeliveryLog({
        channel: "WHATSAPP",
        eventType: "CONNECTION_STATE",
        provider: "BAILEYS_QR",
        recipient: connectedPhone || "GATEWAY",
        subject: connectedName
          ? `Terhubung sebagai ${connectedName}`
          : "WhatsApp Gateway Terhubung",
        status: "CONNECTED",
      }).catch(() => {});
    }

    if (update.connection === "close") {
      this.isConnecting = false;
      this.isConnected = false;
      if (this.activeSocket === sock) {
        this.activeSocket = null;
      }
      this.cleanupSocket(sock);

      if (this.manualClosing || this.stopped) {
        return;
      }

      const statusCode = extractDisconnectStatusCode(update.lastDisconnect?.error);
      const reasonMsg = sanitizeErrorText(
        update.lastDisconnect?.error ?? `Connection closed (${statusCode ?? "unknown"})`
      );

      if (statusCode === this.loggedOutStatusCode) {
        await this.cancelPendingOutboundQueue(
          "Dibatalkan karena sesi WhatsApp loggedOut dari perangkat."
        );
        await clearEncryptedAuthState(this.sessionDir);
        await prisma.whatsAppGatewaySession.update({
          where: { id: this.sessionId },
          data: {
            status: "LOGGED_OUT",
            desiredState: "DISCONNECTED",
            encryptedQr: null,
            qrExpiresAt: null,
            connectedPhone: null,
            connectedName: null,
            lastDisconnectedAt: new Date(),
            lastDisconnectReason:
              "Sesi keluar dari perangkat WhatsApp (loggedOut). Silakan hubungkan dan pindai ulang QR Code.",
            reconnectAttempts: 0,
          },
        });

        await recordDeliveryLog({
          channel: "WHATSAPP",
          eventType: "CONNECTION_STATE",
          provider: "BAILEYS_QR",
          recipient: "GATEWAY",
          status: "DISCONNECTED",
          errorMessage: "Sesi loggedOut dari perangkat. Scan QR ulang diperlukan.",
        }).catch(() => {});
        return;
      }

      if (statusCode === CONNECTION_REPLACED_CODE) {
        this.clearReconnectTimer();
        await prisma.whatsAppGatewaySession.update({
          where: { id: this.sessionId },
          data: {
            status: "ERROR",
            desiredState: "DISCONNECTED",
            encryptedQr: null,
            qrExpiresAt: null,
            lastDisconnectedAt: new Date(),
            lastDisconnectReason:
              "Konflik koneksi (440 connectionReplaced): sesi aktif di tempat lain. Pastikan hanya 1 worker berjalan lalu klik Reconnect.",
          },
        });

        await recordDeliveryLog({
          channel: "WHATSAPP",
          eventType: "CONNECTION_STATE",
          provider: "BAILEYS_QR",
          recipient: "GATEWAY",
          status: "DISCONNECTED",
          errorMessage: "Konflik sesi 440 (connectionReplaced). Auto-reconnect dihentikan.",
        }).catch(() => {});
        return;
      }

      const row = await prisma.whatsAppGatewaySession.findUnique({
        where: { id: this.sessionId },
      });

      if (!row || row.desiredState !== "CONNECTED") {
        await prisma.whatsAppGatewaySession.update({
          where: { id: this.sessionId },
          data: {
            status: "DISCONNECTED",
            encryptedQr: null,
            qrExpiresAt: null,
            lastDisconnectedAt: new Date(),
            lastDisconnectReason: reasonMsg,
          },
        });
        return;
      }

      const nextAttempts = row.reconnectAttempts + 1;
      if (nextAttempts > this.maxReconnectAttempts) {
        this.clearReconnectTimer();
        await prisma.whatsAppGatewaySession.update({
          where: { id: this.sessionId },
          data: {
            status: "ERROR",
            desiredState: "DISCONNECTED",
            encryptedQr: null,
            qrExpiresAt: null,
            reconnectAttempts: nextAttempts,
            lastDisconnectedAt: new Date(),
            lastDisconnectReason: `Batas maksimum reconnect (${this.maxReconnectAttempts}x) tercapai. Klik Reconnect secara manual setelah memeriksa jaringan.`,
          },
        });

        await recordDeliveryLog({
          channel: "WHATSAPP",
          eventType: "CONNECTION_STATE",
          provider: "BAILEYS_QR",
          recipient: "GATEWAY",
          status: "DISCONNECTED",
          errorMessage: `Auto-reconnect dihentikan setelah ${this.maxReconnectAttempts} percobaan gagal.`,
        }).catch(() => {});
        return;
      }

      await prisma.whatsAppGatewaySession.update({
        where: { id: this.sessionId },
        data: {
          status: "CONNECTING",
          encryptedQr: null,
          qrExpiresAt: null,
          reconnectAttempts: nextAttempts,
          lastDisconnectedAt: new Date(),
          lastDisconnectReason: reasonMsg,
        },
      });

      const delayMs = computeBackoffWithJitterMs(
        nextAttempts,
        statusCode === this.restartRequiredStatusCode
      );

      this.clearReconnectTimer();
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        void this.withLifecycleLock(async () => {
          if (this.stopped || !this.lockAcquired) return;
          const current = await prisma.whatsAppGatewaySession.findUnique({
            where: { id: this.sessionId },
            select: { desiredState: true, status: true },
          });
          if (current?.desiredState === "CONNECTED" && current.status !== "ERROR") {
            await this.connectInner();
          }
        }).catch(() => {});
      }, delayMs);
    }
  }

  async disconnectAndWipeSession(performRemoteLogout = true) {
    return this.withLifecycleLock(() =>
      this.disconnectAndWipeSessionInner(performRemoteLogout)
    );
  }

  private async disconnectAndWipeSessionInner(performRemoteLogout = true) {
    this.clearReconnectTimer();
    this.manualClosing = true;
    const sock = this.activeSocket;
    const wasConnected = this.isConnected;
    this.activeSocket = null;
    this.isConnected = false;
    this.isConnecting = false;

    // Step 1: Close & logout active socket cleanly BEFORE deleting encrypted auth files
    if (sock) {
      if (performRemoteLogout && wasConnected && sock.logout) {
        try {
          await sock.logout();
        } catch {
          // best effort
        }
      }
      this.cleanupSocket(sock);
    }

    // Step 2: Cancel pending queue & wipe encrypted session storage securely
    await this.cancelPendingOutboundQueue(
      "Dibatalkan karena WhatsApp Gateway diputus oleh admin."
    );
    await clearEncryptedAuthState(this.sessionDir);

    await prisma.whatsAppGatewaySession.update({
      where: { id: this.sessionId },
      data: {
        status: "DISCONNECTED",
        desiredState: "DISCONNECTED",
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

  async checkQrExpiry() {
    return this.withLifecycleLock(async () => {
      if (this.stopped || !this.lockAcquired) return;
      const row = await prisma.whatsAppGatewaySession.findUnique({
        where: { id: this.sessionId },
      });
      if (
        row &&
        row.status === "QR_READY" &&
        row.desiredState === "CONNECTED" &&
        row.qrExpiresAt &&
        row.qrExpiresAt.getTime() <= Date.now()
      ) {
        this.manualClosing = true;
        const oldSock = this.activeSocket;
        this.activeSocket = null;
        this.isConnected = false;
        this.isConnecting = false;
        this.cleanupSocket(oldSock);

        await prisma.whatsAppGatewaySession.update({
          where: { id: this.sessionId },
          data: {
            status: "CONNECTING",
            encryptedQr: null,
            qrExpiresAt: null,
          },
        });
        await this.connectInner();
      }
    });
  }

  async syncTick() {
    if (this.commandBusy || this.stopped || !this.lockAcquired) return;
    this.commandBusy = true;
    try {
      const row = await this.ensureSessionRow();

      if (row.desiredState === "DISCONNECTED") {
        // Avoid repeated disk I/O if already cleanly DISCONNECTED/LOGGED_OUT without active socket
        const needsCleanup =
          Boolean(this.activeSocket) ||
          this.isConnecting ||
          this.isConnected ||
          (row.status !== "DISCONNECTED" &&
            row.status !== "LOGGED_OUT" &&
            row.status !== "ERROR");

        if (needsCleanup || (row.status === "DISCONNECTED" && (await hasStoredEncryptedSession(this.sessionDir)))) {
          await this.disconnectAndWipeSession(this.isConnected);
        }
        return;
      }

      if (row.desiredState === "RECONNECT_REQUESTED") {
        await this.withLifecycleLock(async () => {
          this.clearReconnectTimer();
          this.manualClosing = true;
          const oldSock = this.activeSocket;
          this.activeSocket = null;
          this.isConnected = false;
          this.isConnecting = false;
          this.cleanupSocket(oldSock);

          await prisma.whatsAppGatewaySession.update({
            where: { id: this.sessionId },
            data: {
              desiredState: "CONNECTED",
              status: "CONNECTING",
              encryptedQr: null,
              qrExpiresAt: null,
              reconnectAttempts: 0,
            },
          });
          await this.connectInner();
        });
        return;
      }

      if (
        row.desiredState === "CONNECTED" &&
        row.status !== "ERROR" &&
        !this.activeSocket &&
        !this.isConnecting &&
        !this.reconnectTimer
      ) {
        await this.connect();
        return;
      }

      if (row.status === "QR_READY") {
        await this.checkQrExpiry();
      }
    } finally {
      this.commandBusy = false;
    }
  }

  private async confirmQueueRowSent(item: PendingSentReconciliation): Promise<boolean> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        if (this.dbWriteHook) {
          await this.dbWriteHook("confirm_sent", item.queueId);
        }

        await prisma.whatsAppOutboundQueue.update({
          where: { id: item.queueId },
          data: {
            status: "SENT",
            providerMessageId: item.providerMessageId,
            sentAt: item.sentAt,
            sentConfirmedAt: new Date(),
            attempts: item.attempts,
            encryptedPayload: "[CLEARED]",
            errorMessage: null,
          },
        });

        if (item.deliveryLogId) {
          await prisma.messageDeliveryLog
            .update({
              where: { id: item.deliveryLogId },
              data: {
                status: "SENT",
                providerMessageId: item.providerMessageId,
                errorMessage: null,
              },
            })
            .catch(() => {});
        }
        return true;
      } catch {
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 150 * attempt));
        }
      }
    }
    return false;
  }

  /**
   * Reconciles messages already accepted by WhatsApp whose DB confirmation previously failed.
   * Never re-sends those messages!
   */
  async reconcilePendingSentConfirmations(): Promise<number> {
    let reconciled = 0;
    for (const [queueId, rec] of Array.from(this.pendingSentReconciliations.entries())) {
      const ok = await this.confirmQueueRowSent(rec);
      if (ok) {
        this.pendingSentReconciliations.delete(queueId);
        reconciled += 1;
      }
    }
    return reconciled;
  }

  /**
   * Marks stale PROCESSING rows (e.g., left behind by a mid-send crash) as FAILED
   * without re-sending them so OTPs/messages are never duplicated after worker restart.
   */
  async recoverStaleProcessingQueue(): Promise<number> {
    const cutoff = new Date(Date.now() - this.processingStaleMs);
    const pendingReconIds = Array.from(this.pendingSentReconciliations.keys());

    const staleRows = await prisma.whatsAppOutboundQueue.findMany({
      where: {
        status: "PROCESSING",
        ...(pendingReconIds.length > 0 ? { id: { notIn: pendingReconIds } } : {}),
        OR: [
          { processingStartedAt: { lt: cutoff } },
          { processingStartedAt: null, updatedAt: { lt: cutoff } },
        ],
      },
      select: { id: true, deliveryLogId: true },
    });

    if (staleRows.length === 0) return 0;

    const msg =
      "Worker terhenti saat status PROCESSING; ditandai gagal tanpa kirim ulang untuk mencegah duplikasi.";

    await prisma.whatsAppOutboundQueue.updateMany({
      where: { id: { in: staleRows.map((r) => r.id) }, status: "PROCESSING" },
      data: {
        status: "FAILED",
        encryptedPayload: "[CLEARED]",
        errorMessage: msg,
      },
    });

    const logIds = staleRows
      .map((r) => r.deliveryLogId)
      .filter((id): id is string => Boolean(id));
    if (logIds.length > 0) {
      await prisma.messageDeliveryLog.updateMany({
        where: { id: { in: logIds } },
        data: { status: "FAILED", errorMessage: msg },
      });
    }

    return staleRows.length;
  }

  async pruneOldRecords(retentionDays = 30): Promise<void> {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    await prisma.whatsAppOutboundQueue.deleteMany({
      where: {
        status: { in: ["SENT", "FAILED", "CANCELLED"] },
        createdAt: { lt: cutoff },
      },
    });
    await prisma.messageDeliveryLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
  }

  async processQueueBatch(maxItems = 5): Promise<number> {
    if (this.queueBusy) return 0;
    this.queueBusy = true;
    let processed = 0;

    try {
      await this.reconcilePendingSentConfirmations();

      if (!this.isConnected || !this.activeSocket) {
        return 0;
      }

      for (let i = 0; i < maxItems; i++) {
        if (!this.isConnected || !this.activeSocket) break;
        const now = new Date();

        const candidate = await prisma.whatsAppOutboundQueue.findFirst({
          where: {
            status: "PENDING",
            nextAttemptAt: { lte: now },
          },
          orderBy: [{ isSensitive: "desc" }, { createdAt: "asc" }],
        });

        if (!candidate) break;

        // Priority 2: Never send expired OTPs or already-consumed OTP challenges!
        let isExpiredOrConsumed = Boolean(
          candidate.expiresAt && candidate.expiresAt.getTime() <= now.getTime()
        );
        if (!isExpiredOrConsumed && candidate.otpChallengeId) {
          const ch = await prisma.otpChallenge.findUnique({
            where: { id: candidate.otpChallengeId },
            select: { expiresAt: true, consumedAt: true },
          });
          if (!ch || ch.consumedAt !== null || ch.expiresAt.getTime() <= now.getTime()) {
            isExpiredOrConsumed = true;
          }
        }

        if (isExpiredOrConsumed) {
          const cancelled = await prisma.whatsAppOutboundQueue.updateMany({
            where: { id: candidate.id, status: "PENDING" },
            data: {
              status: "CANCELLED",
              encryptedPayload: "[CLEARED]",
              errorMessage: "Pesan OTP kedaluwarsa sebelum sempat dikirim.",
            },
          });
          if (cancelled.count > 0 && candidate.deliveryLogId) {
            await prisma.messageDeliveryLog
              .update({
                where: { id: candidate.deliveryLogId },
                data: {
                  status: "SKIPPED",
                  errorMessage: "OTP kedaluwarsa sebelum dikirim.",
                },
              })
              .catch(() => {});
          }
          processed += 1;
          continue;
        }

        const claimed = await prisma.whatsAppOutboundQueue.updateMany({
          where: { id: candidate.id, status: "PENDING" },
          data: {
            status: "PROCESSING",
            processingStartedAt: now,
          },
        });
        if (claimed.count === 0) continue;

        processed += 1;

        if (!candidate.isSensitive && this.minMessageIntervalMs > 0) {
          const elapsed = Date.now() - this.lastNonOtpSentAt;
          if (elapsed < this.minMessageIntervalMs) {
            await new Promise((r) =>
              setTimeout(r, this.minMessageIntervalMs - elapsed)
            );
          }
        }

        let payloadObj: { textBody: string };
        try {
          payloadObj = JSON.parse(decryptSecret(candidate.encryptedPayload)) as {
            textBody: string;
          };
        } catch (err) {
          const safeErr = sanitizeErrorText(err);
          await prisma.whatsAppOutboundQueue.update({
            where: { id: candidate.id },
            data: {
              status: "FAILED",
              encryptedPayload: "[CLEARED]",
              errorMessage: safeErr,
            },
          });
          if (candidate.deliveryLogId) {
            await prisma.messageDeliveryLog
              .update({
                where: { id: candidate.deliveryLogId },
                data: { status: "FAILED", errorMessage: safeErr },
              })
              .catch(() => {});
          }
          continue;
        }

        // Phase A: WhatsApp socket send (strictly isolated from DB persistence!)
        let sentResult: { key?: { id?: string | null } } | undefined;
        let sendError: unknown = null;
        try {
          const jid = `${candidate.recipientPhone}@s.whatsapp.net`;
          sentResult = await this.activeSocket.sendMessage(jid, {
            text: payloadObj.textBody,
          });
        } catch (err) {
          sendError = err;
        }

        if (sendError) {
          const safeErr = sanitizeErrorText(sendError, [payloadObj.textBody], {
            redactOtpDigits: candidate.isSensitive,
          });
          const nextAttemptCount = candidate.attempts + 1;
          // At-most-once for OTP (`isSensitive`): NEVER retry automatically after send uncertainty/failure!
          const effectiveMax = candidate.isSensitive ? 1 : candidate.maxAttempts;
          const retryable = !candidate.isSensitive && nextAttemptCount < effectiveMax;

          await prisma.whatsAppOutboundQueue
            .update({
              where: { id: candidate.id },
              data: {
                status: retryable ? "PENDING" : "FAILED",
                attempts: nextAttemptCount,
                nextAttemptAt: new Date(Date.now() + 5_000 * nextAttemptCount),
                encryptedPayload: retryable ? candidate.encryptedPayload : "[CLEARED]",
                errorMessage: safeErr,
              },
            })
            .catch(() => {});

          if (!retryable && candidate.deliveryLogId) {
            await prisma.messageDeliveryLog
              .update({
                where: { id: candidate.deliveryLogId },
                data: {
                  status: "FAILED",
                  errorMessage: safeErr,
                },
              })
              .catch(() => {});
          }
          continue;
        }

        // Phase B: Provider accepted message — NEVER return to PENDING or resend!
        if (!candidate.isSensitive) {
          this.lastNonOtpSentAt = Date.now();
        }

        const reconciliation: PendingSentReconciliation = {
          queueId: candidate.id,
          providerMessageId: sentResult?.key?.id ?? null,
          attempts: candidate.attempts + 1,
          sentAt: new Date(),
          deliveryLogId: candidate.deliveryLogId,
        };

        const confirmed = await this.confirmQueueRowSent(reconciliation);
        if (!confirmed) {
          // Hold in memory for reconciliation on next tick without resending
          this.pendingSentReconciliations.set(candidate.id, reconciliation);
        }
      }
    } finally {
      this.queueBusy = false;
    }

    return processed;
  }

  getRuntimeState() {
    return {
      instanceId: this.instanceId,
      lockAcquired: this.lockAcquired,
      isConnected: this.isConnected,
      isConnecting: this.isConnecting,
      hasSocket: Boolean(this.activeSocket),
      pendingReconciliations: this.pendingSentReconciliations.size,
    };
  }
}
