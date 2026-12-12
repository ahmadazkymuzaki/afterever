"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { InvitationRenderData, PersonalizedGuestInfo } from "@/lib/invitations/types";

/** Behaviour shared by bespoke invitation themes (Atelier Folio, Pampas Blush, ...). */

export type InvitationMode = "live" | "demo" | "studio-preview";
export type Wish = InvitationRenderData["wishes"][number];
export type RsvpStatus = "ATTENDING" | "NOT_ATTENDING" | "MAYBE";

export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Behaviour hooks
// ---------------------------------------------------------------------------

export function useCountdown(targetIso: string | null) {
  const [left, setLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0, done: false });
  useEffect(() => {
    if (!targetIso) return;
    const calc = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) {
        setLeft({ days: 0, hours: 0, mins: 0, secs: 0, done: true });
        return;
      }
      setLeft({
        days: Math.floor(diff / 86_400_000),
        hours: Math.floor((diff / 3_600_000) % 24),
        mins: Math.floor((diff / 60_000) % 60),
        secs: Math.floor((diff / 1000) % 60),
        done: false,
      });
    };
    calc();
    const id = window.setInterval(calc, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);
  return left;
}

/** Same contract as the classic renderer: POST /api/public/invitations/[slug]/rsvp, simulated outside "live". */
export function useRsvp(
  data: InvitationRenderData,
  mode: InvitationMode,
  personalizedGuest: PersonalizedGuestInfo | null | undefined,
  notify: (msg: string) => void
) {
  const [guestName, setGuestName] = useState(personalizedGuest?.name ?? "");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<RsvpStatus>("ATTENDING");
  const [count, setCount] = useState(2);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wishes, setWishes] = useState<Wish[]>(data.wishes);

  useEffect(() => setWishes(data.wishes), [data.wishes]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!guestName.trim()) {
      setError("Mohon tuliskan nama Anda.");
      return;
    }
    if (mode !== "live") {
      setWishes((prev) => [
        {
          id: `demo-rsvp-${Date.now()}`,
          guestName: guestName.trim(),
          status,
          message: message.trim() || null,
          submittedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setSubmitted(true);
      notify(
        mode === "demo"
          ? "Simulasi Demo RSVP berhasil (tidak tersimpan ke database)."
          : "Preview RSVP berhasil disimulasikan."
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/invitations/${data.slug}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestToken: personalizedGuest?.token,
          guestName,
          phone,
          status,
          attendingCount: status === "NOT_ATTENDING" ? 1 : count,
          message,
        }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Gagal mengirim RSVP.");
      setSubmitted(true);
      if (resData.rsvp) setWishes((prev) => [resData.rsvp, ...prev]);
      notify("Terima kasih! Konfirmasi kehadiran & ucapan Anda telah tersimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim RSVP.");
    } finally {
      setSubmitting(false);
    }
  }

  return {
    guestName, setGuestName, phone, setPhone, status, setStatus, count, setCount,
    message, setMessage, submitting, submitted, setSubmitted, error, wishes, submit,
  };
}
