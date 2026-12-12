import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, differenceInCalendarDays } from "date-fns";
import { id as idLocale } from "date-fns/locale";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format integer IDR amount as Indonesian Rupiah (e.g. Rp 25.000.000).
 */
export function formatIDR(amount: number | null | undefined): string {
  const safe = Math.round(Number(amount ?? 0));
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(safe) ? safe : 0);
}

export function formatDateID(
  date: Date | string | null | undefined,
  pattern = "d MMMM yyyy"
): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "-";
  return format(d, pattern, { locale: idLocale });
}

export function formatDateTimeID(
  date: Date | string | null | undefined
): string {
  return formatDateID(date, "d MMM yyyy, HH:mm");
}

export function daysUntil(date: Date | string | null | undefined): number | null {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return null;
  return differenceInCalendarDays(d, new Date());
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Converts Indonesian local numbers (0812..., +62812..., 62812...) to E.164 digits without '+'.
 */
export function normalizeWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

/**
 * Validates post-auth redirect destinations to prevent open-redirect phishing.
 * Only permits relative paths starting with a single "/" and optional prefix.
 */
export function sanitizeInternalRedirect(
  rawUrl: string | null | undefined,
  fallback: string,
  requiredPrefix?: string,
  disallowPaths?: string[]
): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;

  const pathOnly = trimmed.split(/[?#]/)[0] || "/";
  if (disallowPaths && disallowPaths.length > 0) {
    const blocked = disallowPaths.some((p) => {
      const clean = p.replace(/\/+$/, "") || "/";
      return pathOnly === clean || pathOnly.startsWith(`${clean}/`);
    });
    if (blocked) return fallback;
  }

  if (requiredPrefix) {
    const cleanPrefix = requiredPrefix.replace(/\/+$/, "");
    const matchesPrefix =
      trimmed === cleanPrefix ||
      trimmed.startsWith(`${cleanPrefix}/`) ||
      trimmed.startsWith(`${cleanPrefix}?`);
    if (!matchesPrefix) return fallback;
  }

  return trimmed;
}
