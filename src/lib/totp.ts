import crypto from "crypto";
import {
  decryptSecret,
  encryptSecret,
  getEncryptionKeyStatus,
  SecretCryptoError,
} from "@/lib/settings/crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const lastTotpStepByAdmin = new Map<string, number>();
const MAX_TOTP_STEP_ENTRIES = 2_000;

export function encodeBase32(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i]!;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]!);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

export function generateTotpSecret(bytes = 20): string {
  return encodeBase32(crypto.randomBytes(bytes));
}

export function generateTotpCode(
  secret: string,
  nowMs = Date.now(),
  stepSeconds = 30,
  digits = 6
): string {
  const counter = Math.floor(nowMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);

  const key = decodeBase32(secret);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);

  const mod = 10 ** digits;
  return String(binary % mod).padStart(digits, "0");
}

export function verifyTotpCodeWithStep(
  secret: string,
  code: string,
  window = 1,
  nowMs = Date.now()
): { valid: boolean; step: number | null } {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) {
    return { valid: false, step: null };
  }

  const submittedBuf = Buffer.from(normalized, "utf8");
  const baseStep = Math.floor(nowMs / 1000 / 30);
  for (let offset = -window; offset <= window; offset++) {
    const candidate = generateTotpCode(secret, nowMs + offset * 30_000);
    const candidateBuf = Buffer.from(candidate, "utf8");
    if (
      submittedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(submittedBuf, candidateBuf)
    ) {
      return { valid: true, step: baseStep + offset };
    }
  }

  return { valid: false, step: null };
}

export function verifyTotpCode(
  secret: string,
  code: string,
  window = 1,
  nowMs = Date.now()
): boolean {
  return verifyTotpCodeWithStep(secret, code, window, nowMs).valid;
}

/**
 * Prevents replay of the same TOTP 30-second time-step within the acceptance window.
 */
export function consumeTotpStep(adminId: string, step: number): boolean {
  const last = lastTotpStepByAdmin.get(adminId);
  if (last !== undefined && step <= last) {
    return false;
  }
  if (lastTotpStepByAdmin.size >= MAX_TOTP_STEP_ENTRIES) {
    const oldest = lastTotpStepByAdmin.keys().next().value;
    if (oldest) lastTotpStepByAdmin.delete(oldest);
  }
  lastTotpStepByAdmin.delete(adminId);
  lastTotpStepByAdmin.set(adminId, step);
  return true;
}

export function encryptMfaSecret(secret: string): string {
  if (getEncryptionKeyStatus().valid) {
    return encryptSecret(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new SecretCryptoError(
      "Master encryption key wajib dikonfigurasi sebelum mengaktifkan MFA pada production."
    );
  }
  return secret;
}

export function decryptMfaSecret(stored: string): string {
  if (stored.startsWith("v1:")) {
    return decryptSecret(stored);
  }
  return stored;
}

export function buildOtpAuthUri(
  email: string,
  secret: string,
  issuer = "EverAfter Admin"
): string {
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedAccount = encodeURIComponent(email);
  return `otpauth://totp/${encodedIssuer}:${encodedAccount}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}
