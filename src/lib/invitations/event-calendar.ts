import { isSafeExternalHttpUrl, type InvitationRenderData } from "./types";

/**
 * Small, dependency-free helpers for "Tambah ke Kalender" and "Petunjuk Arah" links.
 * Indonesian time strings ("08:30 - 10:30 WIB") are parsed best-effort; anything we cannot
 * parse falls back to an all-day event so a guest still gets a correct date in their calendar.
 */

export type IndonesianTimeZone = "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";

export function resolveEventTimeZone(timeText?: string | null): IndonesianTimeZone {
  const t = (timeText || "").toUpperCase();
  if (/\bWITA\b/.test(t)) return "Asia/Makassar";
  if (/\bWIT\b/.test(t)) return "Asia/Jayapura";
  return "Asia/Jakarta";
}

/** Extracts up to two HH:MM (or HH.MM) times from a free-form string. */
export function parseTimeRange(timeText?: string | null): { start?: [number, number]; end?: [number, number] } {
  if (!timeText) return {};
  const matches = [...timeText.matchAll(/(\d{1,2})[:.](\d{2})/g)]
    .map((m) => [Number(m[1]), Number(m[2])] as [number, number])
    .filter(([h, m]) => h >= 0 && h < 24 && m >= 0 && m < 60);
  return { start: matches[0], end: matches[1] };
}

/** Calendar date (Y, M, D) of an ISO instant as seen in the event's own time zone. */
function calendarDateParts(iso: string, timeZone: string): [number, number, number] | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return [get("year"), get("month"), get("day")];
}

const pad = (n: number) => String(n).padStart(2, "0");

export interface CalendarEventInput {
  title: string;
  dateIso: string | null;
  timeText?: string | null;
  venue?: string | null;
  address?: string | null;
  details?: string;
}

export function buildGoogleCalendarUrl(event: CalendarEventInput): string | null {
  if (!event.dateIso) return null;
  const tz = resolveEventTimeZone(event.timeText);
  const ymd = calendarDateParts(event.dateIso, tz);
  if (!ymd) return null;
  const [y, m, d] = ymd;
  const { start, end } = parseTimeRange(event.timeText);

  let dates: string;
  if (start) {
    const endHm: [number, number] = end ?? [Math.min(start[0] + 2, 23), start[1]];
    dates = `${y}${pad(m)}${pad(d)}T${pad(start[0])}${pad(start[1])}00/${y}${pad(m)}${pad(d)}T${pad(endHm[0])}${pad(endHm[1])}00`;
  } else {
    const next = new Date(Date.UTC(y, m - 1, d + 1));
    dates = `${y}${pad(m)}${pad(d)}/${next.getUTCFullYear()}${pad(next.getUTCMonth() + 1)}${pad(next.getUTCDate())}`;
  }

  const location = [event.venue, event.address].filter(Boolean).join(", ");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates,
    ctz: tz,
  });
  if (location) params.set("location", location);
  if (event.details) params.set("details", event.details);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Prefers the couple's own Google Maps link; otherwise searches the venue + address. */
export function buildMapsUrl(
  googleMapsUrl?: string | null,
  venue?: string | null,
  address?: string | null
): string | null {
  if (googleMapsUrl && isSafeExternalHttpUrl(googleMapsUrl)) return googleMapsUrl;
  const query = [venue, address].filter(Boolean).join(", ");
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function formatDateLongId(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function downloadCalendarIcs(data: InvitationRenderData) {
  const target = data.akadDate || data.receptionDate;
  if (!target) return;
  const dt = new Date(target);
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00Z`;
  const dtEnd = new Date(dt.getTime() + 3 * 3600 * 1000);
  const endStamp = `${dtEnd.getUTCFullYear()}${pad(dtEnd.getUTCMonth() + 1)}${pad(dtEnd.getUTCDate())}T${pad(dtEnd.getUTCHours())}${pad(dtEnd.getUTCMinutes())}00Z`;
  const summary = `Pernikahan ${data.partner1FullName} & ${data.partner2FullName}`;
  const location = data.akadVenue || data.receptionVenue || "Lokasi Pernikahan";

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EverAfter//Wedding Invitation//ID",
    "BEGIN:VEVENT",
    `UID:${data.slug}-${stamp}@everafter.id`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${stamp}`,
    `DTEND:${endStamp}`,
    `SUMMARY:${summary}`,
    `LOCATION:${location}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${data.slug || "pernikahan"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
