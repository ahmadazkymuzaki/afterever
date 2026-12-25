"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { useMotionScope } from "./motion-scope";

/**
 * Staged reveal: items inside a group fade/rise in order (label → title → line → text → cards →
 * buttons) as they enter the viewport. Pure CSS transitions on opacity/transform/clip-path driven by
 * a `data-rv-state` attribute that JS sets, so:
 *  - server HTML never contains hidden inline styles (content shows without JS);
 *  - a root inline script adds `rv-js` before paint, and a CSS failsafe reveals everything after
 *    2.5s if hydration never happens;
 *  - React re-renders don't wipe the state (React doesn't own the attribute).
 */
export type RevealKind = "block" | "fade" | "side" | "scale" | "word" | "char" | "line" | "image";

const STEP_BY_KIND: Partial<Record<RevealKind, number>> = { word: 0.07, char: 0.022 };
const MAX_BATCH_SECONDS = 0.85;

const GroupContext = createContext(false);
export const useInsideRevealGroup = () => useContext(GroupContext);

function markLive() {
  if (typeof document !== "undefined") document.documentElement.classList.add("rv-live");
}

const AUTO_TAGS = "h1,h2,h3,h4,h5,h6,p,blockquote,li,button,a,img,svg,form,iframe,table,figure,video";

function isCardLike(el: HTMLElement, viewportH: number): boolean {
  if (el.tagName !== "DIV") return false;
  const cs = getComputedStyle(el);
  // Inner scroll areas (guestbook list…) reveal as one block: items clipped inside them
  // would otherwise wait for the inner scroll.
  if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX)) return true;
  const hasBg = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent";
  const hasFrame = cs.boxShadow !== "none" || parseFloat(cs.borderTopWidth) > 0 || cs.backgroundImage !== "none";
  if (!hasBg && !hasFrame) return false;
  if (el.querySelector("h1,h2,[data-rv]")) return false; // containers with titles reveal their parts
  return el.getBoundingClientRect().height < viewportH * 0.7;
}

/** Picks the elements to reveal: explicit [data-rv] items, plus automatic blocks in `auto` mode. */
function collectItems(root: HTMLElement, auto: boolean, kind: RevealKind): HTMLElement[] {
  const ownGroup = (el: Element) => el.parentElement?.closest("[data-rv-group]") === root || el === root;
  const skipped = (el: Element) => Boolean(el.closest("[data-rv-skip]"));
  const explicit = Array.from(root.querySelectorAll<HTMLElement>("[data-rv]")).filter(
    (el) => {
      if (!ownGroup(el) || skipped(el)) return false;
      const outer = el.parentElement?.closest("[data-rv]");
      return !(outer && root.contains(outer)); // nested items move with their parent item
    }
  );
  if (!auto) return explicit;

  const vh = window.innerHeight || 800;
  const candidates = new Set<HTMLElement>(explicit);
  root.querySelectorAll<HTMLElement>(`${AUTO_TAGS},div`).forEach((el) => {
    if (el.hasAttribute("data-rv") || el.hasAttribute("data-rv-group") || !ownGroup(el) || skipped(el)) return;
    if (el.querySelector("[data-rv]")) return;
    if (el.getClientRects().length === 0) return;
    if (el.tagName === "DIV" ? isCardLike(el, vh) : true) candidates.add(el);
  });
  const result: HTMLElement[] = [];
  candidates.forEach((el) => {
    // Keep only the outermost candidate of each branch.
    let p = el.parentElement;
    while (p && p !== root) {
      if (candidates.has(p)) return;
      p = p.parentElement;
    }
    if (getComputedStyle(el).position === "fixed") return;
    if (!el.hasAttribute("data-rv")) {
      const onlyImage =
        el.tagName === "DIV" && el.querySelectorAll("img").length === 1 && !(el.textContent ?? "").trim();
      el.setAttribute("data-rv", onlyImage ? "image" : kind);
    }
    result.push(el);
  });
  return result.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
}

export function RevealGroup({
  as,
  children,
  className,
  style,
  auto = false,
  kind = "block",
  ...rest
}: {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Also reveal headings, paragraphs, cards, images… without explicit RevealItem marks. */
  auto?: boolean;
  /** Default animation for automatic items. */
  kind?: RevealKind;
  [key: `data-${string}`]: string | undefined;
  id?: string;
}) {
  const Tag = (as ?? "div") as ElementType;
  const ref = useRef<HTMLElement | null>(null);
  const { ready, reduced, revealY, stagger, duration, ease } = useMotionScope();

  useEffect(() => {
    markLive();
    const root = ref.current;
    if (!root) return;
    const items = collectItems(root, auto, kind);
    const osReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || osReduced) {
      items.forEach((el) => el.setAttribute("data-rv-state", "done"));
      return;
    }
    items.forEach((el) => {
      const state = el.getAttribute("data-rv-state");
      if (!state) el.setAttribute("data-rv-state", "hidden");
      // A re-run cleared the previous run's finish timers: settle items that were mid-reveal.
      else if (state === "shown") el.setAttribute("data-rv-state", "done");
    });
    if (!ready) return;

    const timers: number[] = [];
    const finish = (el: HTMLElement, after: number) => {
      timers.push(window.setTimeout(() => el.setAttribute("data-rv-state", "done"), after * 1000 + 80));
    };
    const io = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
        if (entering.length === 0) return;
        const steps = entering.map((el) => STEP_BY_KIND[el.getAttribute("data-rv") as RevealKind] ?? stagger);
        const total = steps.slice(0, -1).reduce((s, v) => s + v, 0);
        const squeeze = total > MAX_BATCH_SECONDS ? MAX_BATCH_SECONDS / total : 1;
        let t = 0;
        entering.forEach((el, i) => {
          io.unobserve(el);
          el.style.setProperty("--rv-delay", `${t.toFixed(3)}s`);
          el.setAttribute("data-rv-state", "shown");
          const dur = el.getAttribute("data-rv") === "image" ? duration * 1.3 : duration;
          finish(el, t + dur);
          t += steps[i] * squeeze;
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0 }
    );
    items.forEach((el) => {
      if (el.getAttribute("data-rv-state") === "hidden") io.observe(el);
    });

    // A fast jump (menu link, End key, fling) can carry items past the viewport between two
    // observer checks, so they never "intersect". Show anything already above the viewport at once.
    let lastCheck = 0;
    let pending = 0;
    const sweepPassed = () => {
      pending = 0;
      lastCheck = performance.now();
      let left = 0;
      for (const el of items) {
        if (el.getAttribute("data-rv-state") !== "hidden") continue;
        left++;
        if (el.getBoundingClientRect().bottom < 0) {
          io.unobserve(el);
          el.setAttribute("data-rv-state", "done");
        }
      }
      if (left === 0) window.removeEventListener("scroll", onScroll, true);
    };
    const onScroll = () => {
      if (pending) return;
      const wait = Math.max(0, 160 - (performance.now() - lastCheck));
      pending = window.setTimeout(sweepPassed, wait);
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      if (pending) window.clearTimeout(pending);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [ready, reduced, auto, kind, stagger, duration]);

  const vars = {
    "--rv-y": `${revealY}px`,
    "--rv-dur": `${duration}s`,
    "--rv-ease": `cubic-bezier(${ease.join(",")})`,
  } as CSSProperties;

  return (
    <GroupContext.Provider value>
      <Tag ref={ref} data-rv-group="" className={className} style={{ ...vars, ...style }} {...rest}>
        {children}
      </Tag>
    </GroupContext.Provider>
  );
}

/** Marks one element of a RevealGroup. Outside a group it reveals on its own. */
export function RevealItem({
  as,
  kind = "block",
  className,
  style,
  children,
  ...rest
}: {
  as?: ElementType;
  kind?: RevealKind;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  [key: `data-${string}`]: string | undefined;
  id?: string;
  href?: string;
}) {
  const inGroup = useInsideRevealGroup();
  const Tag = (as ?? "div") as ElementType;
  const node = (
    <Tag data-rv={kind} className={className} style={style} {...rest}>
      {children}
    </Tag>
  );
  if (inGroup) return node;
  return <RevealGroup className="contents">{node}</RevealGroup>;
}
