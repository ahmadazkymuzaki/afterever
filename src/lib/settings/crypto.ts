import crypto from "crypto";

export type EncryptionKeySource =
  | "TRIPAY_CONFIG_ENCRYPTION_KEY"
  | "PLATFORM_ENCRYPTION_KEY"
  | "MISSING"
  | "INVALID";

export interface EncryptionKeyStatus {
  configured: boolean;
  dedicatedKey: boolean;
  valid: boolean;
  source: EncryptionKeySource;
  error?: string;
}

export class SecretCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecretCryptoError";
  }
}

const AAD_LABEL = Buffer.from("everafter-platform-setting-v1", "utf8");
const CIPHER_PREFIX = "v1";

const PLACEHOLDER_KEYS = new Set([
  "replace-with-64-char-random-secret-key",
  "changeme",
  "secret",
  "test",
  "default",
]);

function parseAndValidateMasterKey(): {
  key: Buffer | null;
  status: EncryptionKeyStatus;
} {
  const tripayRaw = process.env.TRIPAY_CONFIG_ENCRYPTION_KEY?.trim() || "";
  const platformRaw = process.env.PLATFORM_ENCRYPTION_KEY?.trim() || "";

  const chosenSource: "TRIPAY_CONFIG_ENCRYPTION_KEY" | "PLATFORM_ENCRYPTION_KEY" | null =
    tripayRaw
      ? "TRIPAY_CONFIG_ENCRYPTION_KEY"
      : platformRaw
        ? "PLATFORM_ENCRYPTION_KEY"
        : null;
  const raw = tripayRaw || platformRaw;

  if (!raw) {
    return {
      key: null,
      status: {
        configured: false,
        dedicatedKey: false,
        valid: false,
        source: "MISSING",
        error:
          "Master encryption key (TRIPAY_CONFIG_ENCRYPTION_KEY atau PLATFORM_ENCRYPTION_KEY) belum dikonfigurasi pada environment server.",
      },
    };
  }

  if (PLACEHOLDER_KEYS.has(raw.toLowerCase())) {
    return {
      key: null,
      status: {
        configured: true,
        dedicatedKey: true,
        valid: false,
        source: "INVALID",
        error:
          "Master encryption key menggunakan nilai placeholder. Gunakan string acak minimal 32 byte.",
      },
    };
  }

  const sessionSecret = process.env.SESSION_SECRET?.trim() || "";
  if (sessionSecret && raw === sessionSecret) {
    return {
      key: null,
      status: {
        configured: true,
        dedicatedKey: false,
        valid: false,
        source: "INVALID",
        error:
          "Master encryption key wajib terpisah dan tidak boleh sama dengan SESSION_SECRET.",
      },
    };
  }

  let keyBuffer: Buffer | null = null;
  if (/^[0-9a-fA-F]+$/.test(raw) && raw.length % 2 === 0 && raw.length >= 64) {
    const decoded = Buffer.from(raw, "hex");
    keyBuffer =
      decoded.length === 32
        ? decoded
        : crypto.createHash("sha256").update(decoded).digest();
  } else if (/^[A-Za-z0-9+/=]+$/.test(raw) && raw.length >= 43) {
    const decoded = Buffer.from(raw, "base64");
    if (decoded.length >= 32) {
      keyBuffer =
        decoded.length === 32
          ? decoded
          : crypto.createHash("sha256").update(decoded).digest();
    }
  }

  if (!keyBuffer) {
    const utf8Bytes = Buffer.byteLength(raw, "utf8");
    if (utf8Bytes < 32) {
      return {
        key: null,
        status: {
          configured: true,
          dedicatedKey: true,
          valid: false,
          source: "INVALID",
          error:
            "Master encryption key tidak valid: panjang minimal 32 byte (atau 64 karakter hex).",
        },
      };
    }
    keyBuffer = crypto.createHash("sha256").update(raw, "utf8").digest();
  }

  return {
    key: keyBuffer,
    status: {
      configured: true,
      dedicatedKey: true,
      valid: true,
      source: chosenSource!,
    },
  };
}

/**
 * Returns non-sensitive status metadata about the server master encryption key.
 * Never returns raw key material or secret values.
 */
export function getEncryptionKeyStatus(): EncryptionKeyStatus {
  return parseAndValidateMasterKey().status;
}

/**
 * Validates that a dedicated >=32-byte master encryption key (distinct from SESSION_SECRET)
 * is configured on the server. Throws SecretCryptoError with a safe message otherwise.
 */
export function assertValidMasterEncryptionKey(): Buffer {
  const { key, status } = parseAndValidateMasterKey();
  if (!key || !status.valid) {
    throw new SecretCryptoError(
      status.error ||
        "Master encryption key belum valid pada environment server."
    );
  }
  return key;
}

/**
 * Encrypts a plaintext credential/session with AES-256-GCM using the server master key.
 */
export function encryptSecret(plaintext: string): string {
  const key = assertValidMasterEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(AAD_LABEL);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return [
    CIPHER_PREFIX,
    iv.toString("base64"),
    tag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * Decrypts a stored AES-256-GCM payload (`v1:<iv>:<tag>:<ciphertext>`).
 */
export function decryptSecret(payload: string): string {
  if (!payload || typeof payload !== "string") {
    throw new SecretCryptoError("Payload kredensial terenkripsi kosong.");
  }

  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    throw new SecretCryptoError("Format enkripsi kredensial tidak dikenali.");
  }

  const key = assertValidMasterEncryptionKey();

  try {
    const iv = Buffer.from(parts[1], "base64");
    const tag = Buffer.from(parts[2], "base64");
    const ciphertext = Buffer.from(parts[3], "base64");

    if (iv.length !== 12 || tag.length !== 16) {
      throw new SecretCryptoError("Metadata enkripsi kredensial tidak valid.");
    }

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(AAD_LABEL);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch (err) {
    if (err instanceof SecretCryptoError) throw err;
    throw new SecretCryptoError(
      "Gagal mendekripsi data terenkripsi. Periksa kesesuaian master encryption key pada environment server."
    );
  }
}

/**
 * Produces a safe UI preview for secret credentials without revealing sensitive characters.
 */
export function maskSecret(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) return "";
  if (trimmed.length < 8) {
    return "••••••••";
  }
  return `••••••••${trimmed.slice(-4)}`;
}

/**
 * Removes bearer tokens, auth headers, URL basic-auth credentials, optional 6-digit OTPs,
 * and explicit secrets from error/log strings.
 */
export function sanitizeErrorText(
  input: unknown,
  secretsToRedact: Array<string | null | undefined> = [],
  options?: { redactOtpDigits?: boolean }
): string {
  let raw =
    input instanceof Error
      ? input.message
      : typeof input === "string"
        ? input
        : (() => {
            try {
              return JSON.stringify(input);
            } catch {
              return String(input);
            }
          })();

  if (!raw) return "Unknown error";

  raw = raw
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/gi, "Bearer [REDACTED]")
    .replace(/Basic\s+[A-Za-z0-9._\-+/=]+/gi, "Basic [REDACTED]")
    .replace(
      /(authorization|x-callback-signature|api[-_]?key|private[-_]?key|access[-_]?token|smtp[-_]?pass(?:word)?)(\s*[:=]\s*)([^\s,;}"']+)/gi,
      "$1$2[REDACTED]"
    )
    .replace(
      /([a-zA-Z]+:\/\/)([^:\s/@]+):([^@\s/]+)@/g,
      "$1[REDACTED]:[REDACTED]@"
    );

  if (options?.redactOtpDigits) {
    raw = raw.replace(/\b\d{6}\b/g, "[OTP_REDACTED]");
  }

  for (const secret of secretsToRedact) {
    if (!secret) continue;
    const trimmed = secret.trim();
    if (trimmed.length >= 6) {
      raw = raw.split(trimmed).join("[REDACTED]");
    }
  }

  return raw.slice(0, 500);
}
