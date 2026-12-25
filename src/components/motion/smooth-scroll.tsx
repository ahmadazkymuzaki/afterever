"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Smooth wheel/trackpad scrolling (Lenis, bundled). Touch keeps native scrolling.
 * One instance per page; it stops while anything holds a lock (opening screen, lightbox, modal)
 * or while the page locks body scroll itself (overflow: hidden), and lets nested scroll areas
 * (guestbook list, dialogs) scroll on their own.
 */
let instance: Lenis | null = null;
const locks = new Set<symbol>();

function bodyLocked() {
  const b = document.body;
  const h = document.documentElement;
  return b.style.overflow === "hidden" || h.style.overflow === "hidden" || getComputedStyle(b).overflow === "hidden";
}

function syncLock() {
  if (!instance) return;
  if (locks.size > 0 || bodyLocked()) {
    if (!instance.isStopped) instance.stop();
  } else if (instance.isStopped) {
    instance.start();
  }
}

export function SmoothScroll({ enabled = true }: { enabled?: boolean }) {
  useEffect(() => {
    if (!enabled || instance) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return;

    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      syncTouch: false,
      allowNestedScroll: true,
      anchors: true,
      autoRaf: true,
    });
    instance = lenis;
    const mo = new MutationObserver(syncLock);
    mo.observe(document.body, { attributes: true, attributeFilter: ["style", "class"] });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    syncLock();
    return () => {
      mo.disconnect();
      lenis.destroy();
      if (instance === lenis) instance = null;
    };
  }, [enabled]);
  return null;
}

/** Holds smooth scrolling (and page scroll) still while `active`. */
export function useSmoothScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const token = Symbol("lock");
    locks.add(token);
    syncLock();
    return () => {
      locks.delete(token);
      syncLock();
    };
  }, [active]);
}

/** Scrolls with Lenis when it is running; returns false so callers can fall back to native scrolling. */
export function smoothScrollTo(target: HTMLElement | number, offset = 0): boolean {
  if (!instance || instance.isStopped) return false;
  instance.scrollTo(target, { offset, duration: 1.2 });
  return true;
}

export function isSmoothScrollActive() {
  return Boolean(instance && !instance.isStopped);
}
