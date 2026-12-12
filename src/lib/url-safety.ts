import dns from "dns";
import net from "net";

function parseIpv4Parts(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}

function parseIpv6Groups(ip: string): number[] | null {
  const halves = ip.split("::");
  if (halves.length > 2) return null;

  const parseSide = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(":");
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]!;
      if (tok.includes(".")) {
        // Embedded IPv4 only valid at end
        if (i !== tokens.length - 1) return null;
        const v4 = parseIpv4Parts(tok);
        if (!v4) return null;
        out.push((v4[0]! << 8) | v4[1]!);
        out.push((v4[2]! << 8) | v4[3]!);
      } else {
        if (!/^[0-9a-f]{1,4}$/i.test(tok)) return null;
        out.push(parseInt(tok, 16));
      }
    }
    return out;
  };

  const left = parseSide(halves[0] ?? "");
  if (!left) return null;

  if (halves.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = parseSide(halves[1] ?? "");
  if (!right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...Array<number>(missing).fill(0), ...right];
}

/**
 * Returns true if an IPv4 or IPv6 address belongs to loopback, private,
 * link-local (including cloud metadata 169.254.169.254), CGNAT, or unspecified space.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const trimmed = ip.trim().replace(/^\[|\]$/g, "");
  if (!trimmed) return true;

  const zoneIdx = trimmed.indexOf("%");
  const clean = (zoneIdx >= 0 ? trimmed.slice(0, zoneIdx) : trimmed).toLowerCase();

  if (net.isIPv4(clean)) {
    const parts = parseIpv4Parts(clean);
    if (!parts) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b! >= 16 && b! <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b! >= 64 && b! <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
    if (a! >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(clean)) {
    const groups = parseIpv6Groups(clean);
    if (!groups) return true;
    const [g0, g1, g2, g3, g4, g5, g6, g7] = groups as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];

    // :: (unspecified) and ::1 (loopback) in any expanded representation
    if (
      g0 === 0 &&
      g1 === 0 &&
      g2 === 0 &&
      g3 === 0 &&
      g4 === 0 &&
      g5 === 0 &&
      g6 === 0 &&
      (g7 === 0 || g7 === 1)
    ) {
      return true;
    }

    // ::ffff:0:0/96 IPv4-mapped IPv6
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
      const mapped = `${(g6 >> 8) & 0xff}.${g6 & 0xff}.${(g7 >> 8) & 0xff}.${g7 & 0xff}`;
      return isPrivateOrReservedIp(mapped);
    }

    // 64:ff9b::/96 (NAT64)
    if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      const embedded = `${(g6 >> 8) & 0xff}.${g6 & 0xff}.${(g7 >> 8) & 0xff}.${g7 & 0xff}`;
      return isPrivateOrReservedIp(embedded);
    }

    // 100::/64 (discard-only)
    if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) {
      return true;
    }

    // 2002::/16 (6to4)
    if (g0 === 0x2002) {
      return true;
    }

    // fe80::/10 (link-local: fe80..febf)
    if ((g0 & 0xffc0) === 0xfe80) {
      return true;
    }

    // fc00::/7 (unique local: fc00..fdff)
    if ((g0 & 0xfe00) === 0xfc00) {
      return true;
    }

    // ff00::/8 (multicast)
    if ((g0 & 0xff00) === 0xff00) {
      return true;
    }

    return false;
  }

  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    host === "metadata.goog" ||
    host === "instance-data"
  ) {
    return true;
  }
  return false;
}

export function validateOutboundUrl(
  rawUrl: string,
  options?: { allowHttp?: boolean; allowLocalhost?: boolean }
): { ok: true; url: URL } | { ok: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reason: "URL eksternal tidak boleh kosong." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Format URL eksternal tidak valid." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, reason: "Skema URL eksternal wajib HTTPS." };
  }
  if (parsed.protocol === "http:" && !options?.allowHttp) {
    return { ok: false, reason: "URL eksternal wajib menggunakan HTTPS." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URL eksternal tidak boleh menyertakan kredensial." };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!options?.allowLocalhost) {
    if (isBlockedHostname(hostname)) {
      return { ok: false, reason: "Hostname internal atau localhost tidak diizinkan." };
    }
    if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
      return { ok: false, reason: "Alamat IP privat atau metadata cloud tidak diizinkan." };
    }
  }

  return { ok: true, url: parsed };
}

/**
 * Validates outbound external URL syntax and resolves DNS records to ensure
 * hostnames do not resolve to loopback, private, link-local, or cloud metadata IPs.
 */
export async function assertSafeOutboundUrl(
  rawUrl: string,
  options?: { allowHttp?: boolean }
): Promise<URL> {
  const syntaxCheck = validateOutboundUrl(rawUrl, options);
  if (!syntaxCheck.ok) {
    throw new Error(syntaxCheck.reason);
  }

  const hostname = syntaxCheck.url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error("Alamat IP privat atau metadata cloud tidak diizinkan.");
    }
    return syntaxCheck.url;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.promises.lookup(hostname, { all: true });
  } catch {
    throw new Error(`Hostname eksternal tidak dapat di-resolve: ${hostname}`);
  }

  if (!records || records.length === 0) {
    throw new Error(`Hostname eksternal tidak memiliki alamat IP valid: ${hostname}`);
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error(
        "URL eksternal mengarah ke jaringan privat/internal dan diblokir."
      );
    }
  }

  return syntaxCheck.url;
}

const ALLOWED_SMTP_PORTS = new Set([25, 465, 587, 2525]);

/**
 * Validates SMTP host and port before establishing an outbound TCP/TLS connection,
 * blocking loopback, private, link-local, metadata, and internal hostnames.
 */
export async function assertSafeSmtpHost(host: string, port: number): Promise<void> {
  const trimmed = host.trim().replace(/^\[|\]$/g, "");
  if (!trimmed) {
    throw new Error("SMTP Host tidak boleh kosong.");
  }
  if (!Number.isInteger(port) || !ALLOWED_SMTP_PORTS.has(port)) {
    throw new Error(
      "SMTP Port harus menggunakan port standar SMTP (25, 465, 587, atau 2525)."
    );
  }
  if (/[\s/?#@:\\]/.test(trimmed)) {
    throw new Error("Format SMTP Host tidak valid.");
  }
  if (isBlockedHostname(trimmed)) {
    throw new Error("SMTP Host internal atau localhost tidak diizinkan.");
  }
  if (net.isIP(trimmed)) {
    if (isPrivateOrReservedIp(trimmed)) {
      throw new Error("Alamat IP privat atau metadata cloud tidak diizinkan untuk SMTP.");
    }
    return;
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.promises.lookup(trimmed, { all: true });
  } catch {
    throw new Error(`SMTP Host tidak dapat di-resolve: ${trimmed}`);
  }
  if (!records || records.length === 0) {
    throw new Error(`SMTP Host tidak memiliki alamat IP valid: ${trimmed}`);
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error("SMTP Host mengarah ke jaringan privat/internal dan diblokir.");
    }
  }
}

/**
 * Validates client-provided links and media URLs against XSS/dangerous schemes
 * such as javascript:, data:, vbscript:, file:, or protocol-relative //evil.com.
 */
export function isSafeClientUrl(
  rawUrl: string | null | undefined,
  options?: { allowRelative?: boolean; allowedHosts?: string[] }
): boolean {
  if (rawUrl === null || rawUrl === undefined) return true;
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;

  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return false;
  }

  const allowRelative = options?.allowRelative !== false;
  if (trimmed.startsWith("/")) {
    if (!allowRelative || trimmed.startsWith("//")) {
      return false;
    }
    return !options?.allowedHosts;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  if (options?.allowedHosts && options.allowedHosts.length > 0) {
    const host = parsed.hostname.toLowerCase();
    return options.allowedHosts.some((allowed) => host === allowed.toLowerCase());
  }

  return true;
}
