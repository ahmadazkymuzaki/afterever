"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { InvitationMode } from "./use-invitation-core";

/** Page behaviour shared by the full-page bespoke themes (Wayang Kelir, Majalah SAH). */

/** "Raden Bagus Aditya" is called Aditya, not Raden. */
export function callName(full: string): string {
  const words = full.trim().split(/\s+/);
  const noble = /^(raden|r\.?|rr\.?|r\.?m\.?|r\.?a\.?|k\.?r\.?t\.?|roro|rara|kanjeng|gusti)$/i;
  let i = 0;
  while (i < words.length - 1 && noble.test(words[i]!)) i++;
  if (i > 0) while (i < words.length - 1 && /^(bagus|mas|ajeng|ayu|roro|rara|tumenggung|arya|adipati|pangeran)$/i.test(words[i]!)) i++;
  return words[i] || full;
}

/** Length of the longest word, so display type can shrink instead of running off a phone screen. */
export function longestWord(name: string, ...texts: string[]): CSSProperties {
  return { [name]: Math.max(1, ...texts.flatMap((t) => t.split(/\s+/).map((w) => w.length))) } as CSSProperties;
}

export interface StoryItem {
  title: string;
  when: string;
  body: string;
}

/** Reads "Judul (tahun) — cerita" paragraphs; anything else becomes an untitled part. */
export function parseStory(raw: string | null | undefined, fallbackTitle: (index: number) => string): StoryItem[] {
  return (raw || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s, i) => {
      const m = s.match(/^([^(—–]{2,60}?)\s*(?:\(([^)]+)\))?\s*[—–]\s*(.+)$/s);
      return { title: m?.[1]?.trim() || fallbackTitle(i), when: m?.[2]?.trim() || "", body: m?.[3]?.trim() || s };
    });
}

/**
 * Real size of the "screen" the theme draws on: the phone frame when contained, or the window minus
 * the sticky toolbar the demo page keeps above the invitation.
 */
export function useStageMetrics(rootRef: RefObject<HTMLDivElement | null>, contained: boolean, mode: InvitationMode) {
  const [frameHeight, setFrameHeight] = useState<number | null>(null);
  const [topOffset, setTopOffset] = useState(0);
  useEffect(() => {
    if (!contained || !rootRef.current) {
      setFrameHeight(null);
      return;
    }
    const ro = new ResizeObserver(([e]) => e && setFrameHeight(Math.round(e.contentRect.height)));
    ro.observe(rootRef.current);
    return () => ro.disconnect();
  }, [contained, rootRef]);
  useEffect(() => {
    if (contained || mode !== "demo") {
      setTopOffset(0);
      return;
    }
    const measure = () => rootRef.current && setTopOffset(Math.round(rootRef.current.getBoundingClientRect().top + window.scrollY));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [contained, mode, rootRef]);
  const stage = frameHeight ? `${frameHeight}px` : topOffset ? `calc(100svh - ${topOffset}px)` : "100svh";
  return { stage, topOffset };
}

export function useNotice(ms = 2600) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const notify = useCallback(
    (msg: string) => {
      setMessage(msg);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMessage(null), ms);
    },
    [ms]
  );
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);
  return [message, notify] as const;
}

export function useBodyLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}
