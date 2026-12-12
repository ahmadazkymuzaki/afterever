export type SecurityEventCategory =
  | "AUTH"
  | "ACCESS_CONTROL"
  | "CSRF"
  | "UPLOAD"
  | "SSRF"
  | "RATE_LIMIT"
  | "CRYPTO"
  | "WEBHOOK";

const SENSITIVE_KEY_RE =
  /password|secret|token|otp|code|cookie|authorization|apikey|api_key|privatekey|private_key|mfasecret|hash|session/i;

function maskEmail(email: string): string {
  const atIdx = email.indexOf("@");
  if (atIdx <= 1) return "***";
  const local = email.slice(0, atIdx);
  const domain = email.slice(atIdx);
  return `${local.slice(0, 2)}***${domain}`;
}

/**
 * Recursively strips/masks secrets, tokens, passwords, OTPs, and PII before logging.
 */
export function redactForLog(obj: unknown, depth = 0): unknown {
  if (depth > 5) return "[MAX_DEPTH]";
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "string") {
    return obj.length > 300 ? `${obj.slice(0, 300)}...[truncated]` : obj;
  }
  if (typeof obj === "number" || typeof obj === "boolean") return obj;
  if (obj instanceof Date) return obj.toISOString();

  if (Array.isArray(obj)) {
    return obj.slice(0, 50).map((item) => redactForLog(item, depth + 1));
  }

  if (typeof obj === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = "[REDACTED]";
      } else if (/email/i.test(k) && typeof v === "string" && v.includes("@")) {
        out[k] = maskEmail(v);
      } else {
        out[k] = redactForLog(v, depth + 1);
      }
    }
    return out;
  }

  return String(obj);
}

/**
 * Emits a structured JSON security event log line without secrets or raw credentials.
 */
export function logSecurityEvent(params: {
  level?: "info" | "warn" | "error";
  category: SecurityEventCategory;
  event: string;
  ip?: string | null;
  actorId?: string | null;
  workspaceId?: string | null;
  path?: string | null;
  status?: number;
  detail?: Record<string, unknown>;
}) {
  const payload = {
    source: "everafter-security",
    ts: new Date().toISOString(),
    level: params.level ?? "info",
    category: params.category,
    event: params.event,
    ...(params.ip ? { ip: params.ip } : {}),
    ...(params.actorId ? { actorId: params.actorId } : {}),
    ...(params.workspaceId ? { workspaceId: params.workspaceId } : {}),
    ...(params.path ? { path: params.path } : {}),
    ...(params.status !== undefined ? { status: params.status } : {}),
    ...(params.detail
      ? { detail: redactForLog(params.detail) as Record<string, unknown> }
      : {}),
  };

  const line = JSON.stringify(payload);
  if (params.level === "warn" || params.level === "error") {
    console.warn(line);
  } else {
    console.info(line);
  }
}
