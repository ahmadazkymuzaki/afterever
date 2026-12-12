type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
const lockoutBuckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;
const PRUNE_THRESHOLD = 5_000;
let checkCounter = 0;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function isLockoutKey(key: string): boolean {
  return (
    key.startsWith("login-acct:") ||
    key.startsWith("admin-login-acct:") ||
    key.startsWith("admin-mfa-acct:")
  );
}

function getBucketStore(key: string): Map<string, Bucket> {
  return isLockoutKey(key) ? lockoutBuckets : buckets;
}

function pruneExpiredBuckets(now: number) {
  for (const [k, b] of buckets) {
    if (b.resetAt <= now) {
      buckets.delete(k);
    }
  }
  for (const [k, b] of lockoutBuckets) {
    if (b.resetAt <= now) {
      lockoutBuckets.delete(k);
    }
  }
  while (buckets.size > MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
  while (lockoutBuckets.size > MAX_BUCKETS) {
    const oldestKey = lockoutBuckets.keys().next().value;
    if (!oldestKey) break;
    lockoutBuckets.delete(oldestKey);
  }
}

/**
 * In-memory rate limiter keyed by IP/account + action with bounded memory
 * and isolated account-lockout storage to prevent FIFO eviction bypasses.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  checkCounter += 1;
  if (checkCounter % 256 === 0 || buckets.size > PRUNE_THRESHOLD || lockoutBuckets.size > PRUNE_THRESHOLD) {
    pruneExpiredBuckets(now);
  }

  const store = getBucketStore(key);
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    store.delete(key);
    store.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/**
 * Peeks at an active rate-limit bucket without incrementing its counter.
 * Useful for per-account failed login throttling before verifying credentials.
 */
export function isRateLimited(key: string, limit: number): RateLimitResult {
  const now = Date.now();
  const existing = getBucketStore(key).get(key);
  if (!existing || existing.resetAt <= now) {
    return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
  }
  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
  lockoutBuckets.delete(key);
}

export function clearAllRateLimits(): void {
  buckets.clear();
  lockoutBuckets.clear();
}

function sanitizeIp(
  raw: string | null | undefined,
  pick: "first" | "last" = "first"
): string | null {
  if (!raw) return null;
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const chosen = pick === "last" ? parts[parts.length - 1] : parts[0];
  if (!chosen) return null;
  const cleaned = chosen.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64);
  return cleaned || null;
}

/**
 * Resolves the client IP only from trusted proxy headers when TRUST_PROXY=true/1.
 * Ignores CF-Connecting-IP unless TRUST_CLOUDFLARE=true/1, and selects the rightmost
 * X-Forwarded-For entry appended by the trusted proxy to prevent header spoofing.
 */
export function getClientIp(headers: Headers): string {
  const trustProxy =
    process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1";
  if (!trustProxy) {
    return "direct";
  }

  const trustCloudflare =
    process.env.TRUST_CLOUDFLARE === "true" ||
    process.env.TRUST_CLOUDFLARE === "1";

  if (trustCloudflare) {
    const cfIp = sanitizeIp(headers.get("cf-connecting-ip"), "first");
    if (cfIp) return cfIp;
  }

  return (
    sanitizeIp(headers.get("x-real-ip"), "first") ??
    sanitizeIp(headers.get("x-forwarded-for"), "last") ??
    "unknown"
  );
}
