import "dotenv/config";
import { ensureSqlitePragmas, prisma } from "../lib/prisma";
import {
  assertValidMasterEncryptionKey,
  sanitizeErrorText,
} from "../lib/settings/crypto";
import { BaileysGatewayEngine } from "../lib/whatsapp/baileys-gateway";

async function main() {
  try {
    assertValidMasterEncryptionKey();
  } catch (err) {
    console.error(
      `[EverAfter WA Worker] Startup blocked (invalid master encryption key): ${sanitizeErrorText(err)}`
    );
    process.exit(1);
  }

  await ensureSqlitePragmas();

  const baileys = await import("@whiskeysockets/baileys");
  const makeWASocket = baileys.default;
  const {
    Browsers,
    BufferJSON,
    DisconnectReason,
    fetchLatestBaileysVersion,
    initAuthCreds,
    proto,
  } = baileys;

  // Minimal silent Pino-compatible logger so Baileys NEVER writes credentials or QR to stdout
  const silentLogger = {
    level: "silent",
    fatal: () => {},
    error: () => {},
    warn: () => {},
    info: () => {},
    debug: () => {},
    trace: () => {},
    child: () => silentLogger,
  };

  const engine = new BaileysGatewayEngine({
    authDeps: {
      initAuthCreds: initAuthCreds as unknown as () => Record<string, unknown>,
      BufferJSON,
      protoAppStateSyncKeyDataFromObject: (obj) =>
        proto.Message.AppStateSyncKeyData.fromObject(obj),
    },
    loggedOutStatusCode: DisconnectReason.loggedOut,
    restartRequiredStatusCode: DisconnectReason.restartRequired,
    socketFactory: async ({ auth }) => {
      const { version } = await fetchLatestBaileysVersion().catch(() => ({
        version: undefined,
      }));
      const sock = makeWASocket({
        version,
        auth: auth as Parameters<typeof makeWASocket>[0]["auth"],
        logger: silentLogger as unknown as Parameters<typeof makeWASocket>[0]["logger"],
        browser: Browsers.ubuntu("EverAfter Gateway"),
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        syncFullHistory: false,
        connectTimeoutMs: 30_000,
      });

      return {
        get user() {
          return sock.user;
        },
        ev: {
          on: (event, listener) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            sock.ev.on(event as any, listener as any);
          },
          removeAllListeners: (event) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            sock.ev.removeAllListeners(event as any);
          },
        },
        sendMessage: async (jid, content) => {
          const res = await sock.sendMessage(jid, content);
          return res ? { key: { id: res.key?.id ?? null } } : undefined;
        },
        logout: () => sock.logout(),
        end: (err) => sock.end(err),
      };
    },
  });

  let shuttingDown = false;
  const shutdown = async (reason: string, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[EverAfter WA Worker] Stopping (${reason})...`);
    await engine.stop().catch(() => {});
    await prisma.$disconnect().catch(() => {});
    process.exit(exitCode);
  };

  process.on("SIGINT", () => void shutdown("SIGINT", 0));
  process.on("SIGTERM", () => void shutdown("SIGTERM", 0));
  process.on("unhandledRejection", (reason) => {
    console.error(
      `[EverAfter WA Worker] Unhandled rejection: ${sanitizeErrorText(reason, [], { redactOtpDigits: true })}`
    );
    void shutdown("unhandledRejection", 1);
  });
  process.on("uncaughtException", (err) => {
    console.error(
      `[EverAfter WA Worker] Uncaught exception: ${sanitizeErrorText(err, [], { redactOtpDigits: true })}`
    );
    void shutdown("uncaughtException", 1);
  });

  const started = await engine.start();
  if (!started) {
    console.warn(
      "[EverAfter WA Worker] Another worker already owns the platform-default singleton lock. Exiting cleanly."
    );
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  }

  console.log(
    `[EverAfter WA Worker] Started with singleton lock (PID ${process.pid}). Polling WhatsApp Gateway commands & queue.`
  );
}

main().catch(async (err) => {
  console.error(
    `[EverAfter WA Worker] Fatal error: ${sanitizeErrorText(err, [], { redactOtpDigits: true })}`
  );
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
