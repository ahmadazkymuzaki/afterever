import { logSecurityEvent } from "@/lib/security-log";

export interface RequestOriginInfo {
  host: string;
  protocol: "http" | "https";
  origin: string;
}

function isTrustProxyEnabled(): boolean {
  return process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1";
}

function stripPort(hostHeader: string): string {
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.startsWith("[")) {
    const closeIdx = trimmed.indexOf("]");
    return closeIdx >= 0 ? trimmed.slice(0, closeIdx + 1) : trimmed;
  }
  const colonIdx = trimmed.indexOf(":");
  return colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed;
}

/**
 * Returns true if the hostname is loopback (localhost, 127.0.0.1, ::1)
 * or an RFC1918 private LAN IPv4 address (10.x, 172.16-31.x, 192.168.x).
 */
export function isPrivateOrLocalHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const hostname = stripPort(host);
  if (!hostname) return false;
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  ) {
    return true;
  }

  const parts = hostname.split(".");
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }

  const [a, b] = nums as [number, number, number, number];
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

function parseUrlProtocol(raw: string | null | undefined): "http" | "https" | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === "https:") return "https";
    if (u.protocol === "http:") return "http";
  } catch {
    // ignore invalid URL
  }
  return null;
}

function extractForwardedProto(reqHeaders?: Headers | null): "http" | "https" | null {
  if (!reqHeaders) return null;

  // Inspect proxy proto headers carefully:
  // If behind trusted proxy OR if an external proxy explicitly declares HTTPS, honor HTTPS.
  const trustProxy = isTrustProxyEnabled();
  const xfp = reqHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (xfp === "https") {
    return "https";
  }
  if (xfp === "http" && trustProxy) {
    return "http";
  }

  const forwarded = reqHeaders.get("forwarded");
  if (forwarded) {
    const match = forwarded.match(/proto=(https?)/i);
    if (match?.[1]) {
      const p = match[1].toLowerCase();
      if (p === "https") return "https";
      if (p === "http" && trustProxy) return "http";
    }
  }

  return null;
}

/**
 * Extracts sanitized host, protocol, and origin from request headers/URL without hardcoding localhost.
 */
export function getRequestOriginInfo(
  reqHeaders?: Headers | null,
  reqUrl?: string | null
): RequestOriginInfo {
  const trustProxy = isTrustProxyEnabled();
  const xfh = trustProxy
    ? reqHeaders?.get("x-forwarded-host")?.split(",")[0]?.trim()
    : undefined;
  const hostHeader = reqHeaders?.get("host")?.split(",")[0]?.trim();

  let urlHost = "";
  let urlProto: "http" | "https" | null = null;
  if (reqUrl) {
    try {
      const parsed = new URL(reqUrl);
      urlHost = parsed.host;
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        urlProto = parsed.protocol === "https:" ? "https" : "http";
      }
    } catch {
      // ignore relative/unparseable requestUrl
    }
  }

  const host = xfh || hostHeader || urlHost || "unknown";
  const forwardedProto = extractForwardedProto(reqHeaders);
  const originProto = parseUrlProtocol(reqHeaders?.get("origin"));
  const refererProto = parseUrlProtocol(reqHeaders?.get("referer"));
  const envProto =
    parseUrlProtocol(process.env.APP_URL) ??
    parseUrlProtocol(process.env.NEXT_PUBLIC_APP_URL);

  const protocol: "http" | "https" =
    forwardedProto ??
    urlProto ??
    originProto ??
    refererProto ??
    envProto ??
    (process.env.NODE_ENV === "production" && !isPrivateOrLocalHost(host)
      ? "https"
      : "http");

  return {
    host,
    protocol,
    origin: host !== "unknown" ? `${protocol}://${host}` : "",
  };
}

/**
 * Determines whether authentication cookies should set the `Secure` attribute.
 * - Always true when COOKIE_SECURE="true" or when the request arrived via HTTPS.
 * - False on plain HTTP localhost / 127.0.0.1 / LAN IP (even in NODE_ENV=production),
 *   so browsers do NOT silently reject session cookies on HTTP LAN testing.
 * - Defaults to true on public non-local production hosts.
 */
export function shouldUseSecureCookies(
  reqHeaders?: Headers | null,
  reqUrl?: string | null
): boolean {
  const forcedEnv = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (forcedEnv === "true" || forcedEnv === "1") {
    return true;
  }

  const info = getRequestOriginInfo(reqHeaders, reqUrl);

  // Never downgrade an actual HTTPS request to non-Secure cookies
  const forwardedProto = extractForwardedProto(reqHeaders);
  const urlProto = parseUrlProtocol(reqUrl);
  const originProto = parseUrlProtocol(reqHeaders?.get("origin"));
  if (
    forwardedProto === "https" ||
    urlProto === "https" ||
    originProto === "https"
  ) {
    return true;
  }

  if (forcedEnv === "false" || forcedEnv === "0") {
    return false;
  }

  // Request explicitly arrived over plain HTTP (e.g., http://localhost:3000 or http://192.168.x.x:3000)
  if (
    urlProto === "http" ||
    originProto === "http" ||
    forwardedProto === "http"
  ) {
    return false;
  }

  if (isPrivateOrLocalHost(info.host)) {
    return false;
  }

  // Fallback for non-HTTP-header contexts (unit tests or production domain without forwarded headers)
  const appUrlProto =
    parseUrlProtocol(process.env.APP_URL) ??
    parseUrlProtocol(process.env.NEXT_PUBLIC_APP_URL);
  if (appUrlProto === "http") {
    return false;
  }

  return process.env.NODE_ENV === "production";
}

export function buildSessionCookieOptions(
  expiresAt: Date,
  reqHeaders?: Headers | null,
  reqUrl?: string | null
) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: shouldUseSecureCookies(reqHeaders, reqUrl),
    path: "/" as const,
    expires: expiresAt,
  };
}

export function buildClearCookieOptions(
  reqHeaders?: Headers | null,
  reqUrl?: string | null
) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: shouldUseSecureCookies(reqHeaders, reqUrl),
    path: "/" as const,
    maxAge: 0,
    expires: new Date(0),
  };
}

export function logAuthDiagnostic(params: {
  event: string;
  level?: "info" | "warn" | "error";
  actorId?: string | null;
  ip?: string | null;
  path: string;
  reqHeaders?: Headers | null;
  reqUrl?: string | null;
  status?: number;
  detail?: Record<string, unknown>;
}) {
  const info = getRequestOriginInfo(params.reqHeaders, params.reqUrl);
  const secureCookie = shouldUseSecureCookies(params.reqHeaders, params.reqUrl);
  logSecurityEvent({
    level: params.level ?? "info",
    category: "AUTH",
    event: params.event,
    ip: params.ip,
    actorId: params.actorId,
    path: params.path,
    status: params.status,
    detail: {
      host: info.host,
      protocol: info.protocol,
      secureCookie,
      ...(params.detail ?? {}),
    },
  });
}
