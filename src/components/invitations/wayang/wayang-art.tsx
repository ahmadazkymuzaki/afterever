"use client";

import { useEffect, useId, useRef, type MutableRefObject, type ReactNode } from "react";

/**
 * Hand-drawn shadow-puppet art for the "wayang-kelir" theme.
 * Everything is a silhouette in INK; the lighter strokes are the tatahan (perforations) where
 * lamp light passes through the leather.
 */

export const INK = "#1C0E07";
const GOLD = "#F4C56D";
const RED = "#C9452A";

const r1 = (n: number) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------------------
// Kayon / gunungan
// ---------------------------------------------------------------------------

export const KAYON_PATH =
  "M200 6 C212 62 252 118 292 184 C340 262 378 326 372 396 C368 440 346 472 316 492 C330 518 331 546 324 574 L76 574 C69 546 70 518 84 492 C54 472 32 440 28 396 C22 326 60 262 108 184 C148 118 188 62 200 6 Z";

const LEAF = "M0 0 C6 -5 6 -14 0 -21 C-6 -14 -6 -5 0 0Z";

/** Museum pieces, cut out of their backgrounds. Sources and licences: public/demo/wayang/CREDITS.md. */
export const WAYANG_ART = {
  male: { src: "/demo/wayang/arjuna.webp", width: 617, height: 1100, name: "Arjuna" },
  female: { src: "/demo/wayang/srikandi.webp", width: 584, height: 740, name: "Srikandi" },
  kayon: { src: "/demo/wayang/gunungan.webp", width: 653, height: 1500, name: "Gunungan" },
} as const;

/** Female puppets are cut shorter than the knights they stand beside (same scale on the plates). */
const FIGURE_HEIGHT = { male: 1, female: 0.67 } as const;

export function Kayon({ className, priority = false }: { className?: string; priority?: boolean }) {
  const art = WAYANG_ART.kayon;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={art.src}
      width={art.width}
      height={art.height}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={className}
    />
  );
}

/** Portrait held inside a kayon outline: leather rim, beaded perforation, photo in the middle. */
/** SVG ids: pass `uid` when the art is rendered through next/dynamic, where useId differs between server and browser. */
const svgId = (uid: string | undefined, reactId: string) => (uid ? `wk-${uid}` : reactId.replace(/:/g, ""));

export function KayonPortrait({ src, alt, initial, className, uid }: { src: string | null; alt: string; initial: string; className?: string; uid?: string }) {
  const id = svgId(uid, useId());
  return (
    <svg viewBox="0 0 400 680" className={className} role="img" aria-label={alt}>
      <defs>
        <clipPath id={`kp${id}`}>
          <path d={KAYON_PATH} transform="translate(200 312) scale(0.86 0.885) translate(-200 -312)" />
        </clipPath>
      </defs>
      <path d="M195 560 L198 680 L202 680 L205 560Z" fill={INK} />
      <path d={KAYON_PATH} fill={INK} />
      <path
        d={KAYON_PATH}
        transform="translate(200 306) scale(0.93 0.943) translate(-200 -306)"
        fill="none"
        stroke={GOLD}
        strokeWidth="5"
        strokeDasharray="0.1 10"
        strokeLinecap="round"
      />
      <g clipPath={`url(#kp${id})`}>
        <rect width="400" height="600" fill="#E9BF7C" />
        {src ? (
          <image href={src} x="20" y="30" width="360" height="545" preserveAspectRatio="xMidYMid slice" style={{ filter: "sepia(0.32) contrast(1.04)" }} />
        ) : (
          <text x="200" y="400" textAnchor="middle" fontSize="190" fill={INK} style={{ fontFamily: "var(--wk-display)" }}>
            {initial}
          </text>
        )}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Articulated puppets
// ---------------------------------------------------------------------------

/** Angles in degrees. 0 = arm hanging down, negative = forward. x is a 0..1 position across the stage. */
export interface Pose {
  x: number;
  lean: number;
  /** 0 = pressed against the screen, 1 = far from it (larger and blurred, like a real shadow). */
  depth: number;
  sf: number;
  ef: number;
  sb: number;
  eb: number;
}

export const POSES = {
  rest: { lean: 0, depth: 0, sf: -14, ef: -20, sb: 10, eb: -16 },
  sembah: { lean: 5, depth: 0, sf: -50, ef: -150, sb: -44, eb: -146 },
  reach: { lean: 3, depth: 0, sf: -74, ef: -12, sb: 14, eb: -24 },
  waist: { lean: -2, depth: 0, sf: -32, ef: -62, sb: 34, eb: -78 },
} satisfies Record<string, Omit<Pose, "x">>;

type JointKey = keyof Pose;
const KEYS: JointKey[] = ["x", "lean", "depth", "sf", "ef", "sb", "eb"];

/**
 * One puppet. `target` is mutated by the scene; springs carry it there, so the figure overshoots
 * and settles the way leather on a horn rod does. The loop only runs while the stage is on screen.
 *
 * look "leather": the painted side the dalang sees, with its shadow cast on the kelir behind it.
 * look "shadow": what the audience sees from the other side of the screen.
 * The images already face each other (Arjuna right, Srikandi left), so `flip` is not applied.
 */
export function Puppet({
  kind,
  target,
  start,
  reduced,
  look = "leather",
}: {
  kind: "male" | "female";
  flip?: boolean;
  target: MutableRefObject<Pose>;
  start: Pose;
  reduced: boolean;
  uid?: string;
  look?: "leather" | "shadow";
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const figure = useRef<HTMLDivElement | null>(null);
  const startRef = useRef(start);
  const art = WAYANG_ART[kind];

  useEffect(() => {
    const el = box.current;
    const stage = el?.parentElement;
    if (!el || !stage) return;
    const pos: Pose = { ...startRef.current };
    const vel: Pose = { x: 0, lean: 0, depth: 0, sf: 0, ef: 0, sb: 0, eb: 0 };
    let width = stage.clientWidth;
    // On a wide screen the pair stays within arm's reach instead of drifting to the edges.
    let spread = Math.min(width, stage.clientHeight * 1.45);
    let raf = 0;
    let last = 0;
    let blurred = -1;
    const phase = kind === "male" ? 0 : 1.7;

    const paint = (t: number) => {
      const breathe = reduced ? 0 : Math.sin(t / 900 + phase);
      const s = 1 + pos.depth * 0.4;
      el.style.transform = `translate3d(${r1(width / 2 + (pos.x - 0.5) * spread)}px,0,0) translateX(-50%) scale(${s.toFixed(3)})`;
      el.style.opacity = String(Math.max(0, Math.min(1, 1 - pos.depth * 0.75)));
      // A puppet held away from the screen throws a soft shadow. Only repaint the blur when it changes.
      const blur = look === "shadow" ? Math.round(pos.depth * 10) : 0;
      if (blur !== blurred) {
        el.style.setProperty("--wk-depth-blur", `${blur}px`);
        blurred = blur;
      }
      // Lean on the rod, and the small sway of a hand holding it; arm swings become a nod.
      const nod = (pos.sf - startRef.current.sf) * 0.04;
      if (figure.current) figure.current.style.transform = `rotate(${(pos.lean + nod + breathe * 0.7).toFixed(2)}deg)`;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
      last = now;
      for (const k of KEYS) {
        if (reduced) {
          pos[k] = target.current[k];
          continue;
        }
        const travel = k === "x" || k === "depth";
        vel[k] += ((travel ? 22 : 62) * (target.current[k] - pos[k]) - (travel ? 8.6 : 7.4) * vel[k]) * dt;
        pos[k] += vel[k] * dt;
      }
      if (pos.depth < 0) pos.depth = 0;
      paint(now);
      raf = requestAnimationFrame(tick);
    };

    paint(0);
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (entry?.isIntersecting) raf = requestAnimationFrame(tick);
    });
    io.observe(stage);
    const ro = new ResizeObserver(() => {
      width = stage.clientWidth;
      spread = Math.min(width, stage.clientHeight * 1.45);
    });
    ro.observe(stage);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [kind, reduced, target, look]);

  const s0 = 1 + start.depth * 0.4;
  const img = (className: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={art.src} width={art.width} height={art.height} alt="" draggable={false} decoding="async" className={className} />
  );

  return (
    <div
      ref={box}
      className="wk-puppet"
      data-look={look}
      data-kind={kind}
      style={{ transform: `translateX(-50%) scale(${s0})`, left: 0, opacity: Math.max(0, 1 - start.depth * 0.75) }}
      aria-hidden="true"
    >
      <div ref={figure} className="wk-figure" style={{ height: `${FIGURE_HEIGHT[kind] * 100}%` }}>
        {look === "leather" && img("wk-cast")}
        {img("wk-body")}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Scenery
// ---------------------------------------------------------------------------

export function Joglo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 330" className={className} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <g fill={INK}>
        <path d="M322 38 L478 38 L520 128 L280 128Z" />
        <path d="M316 40 C304 30 306 14 320 12 C316 22 324 30 334 32 H466 C476 30 484 22 480 12 C494 14 496 30 484 40Z" />
        <path d="M272 134 L528 134 L636 184 L164 184Z" />
        <path d="M156 190 L644 190 L764 226 L36 226Z" />
        <path d="M60 226 h12 v78 h-12Z M728 226 h12 v78 h-12Z M170 226 h13 v78 h-13Z M617 226 h13 v78 h-13Z M286 226 h17 v78 h-17Z M497 226 h17 v78 h-17Z" />
        <path d="M20 304 H780 V316 H800 V330 H0 V316 H20Z" />
        <path d="M340 236 H460 V304 H340Z" />
      </g>
      <g stroke={GOLD} fill="none" strokeWidth="2.4">
        <path d="M330 52 L292 120 M356 52 L334 120 M384 52 L378 120 M416 52 L422 120 M444 52 L466 120 M470 52 L508 120" />
        <path d="M284 142 L196 178 M330 142 L276 178 M376 142 L360 178 M424 142 L440 178 M470 142 L524 178 M516 142 L604 178" />
        <path d="M64 220 H736" strokeDasharray="0.1 11" strokeWidth="5" strokeLinecap="round" />
        <path d="M350 246 H396 V302 M404 302 V246 H450 M350 246 V302 M450 246 V302" stroke={RED} strokeWidth="3" />
        <path d="M373 256 l9 14 l-9 14 l-9 -14Z M427 256 l9 14 l-9 14 l-9 -14Z" />
        <path d="M10 323 H790" stroke={RED} />
      </g>
    </svg>
  );
}

export function Tree({ className }: { className?: string }) {
  const clumps: Array<[number, number, number]> = [
    [150, 90, 62], [92, 132, 50], [212, 128, 54], [58, 186, 40], [146, 164, 56], [246, 184, 42], [196, 60, 36], [108, 66, 38],
  ];
  return (
    <svg viewBox="0 0 300 480" className={className} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <path d="M136 474 C146 400 132 330 146 230 C120 216 96 206 78 190 L84 184 C108 198 130 206 150 208 L156 208 C176 204 206 198 228 184 L234 192 C210 210 184 220 162 230 C164 330 158 400 178 474Z" fill={INK} />
      {clumps.map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill={INK} />
          {Array.from({ length: 9 }, (_, k) => {
            const a = (k / 9) * Math.PI * 2 + i;
            return (
              <path
                key={k}
                d={LEAF}
                fill={(k + i) % 4 === 0 ? RED : GOLD}
                transform={`translate(${r1(x + Math.cos(a) * r * 0.62)} ${r1(y + Math.sin(a) * r * 0.62)}) rotate(${Math.round((a * 180) / Math.PI + 90)}) scale(0.72)`}
              />
            );
          })}
        </g>
      ))}
      <path d="M152 460 C156 390 148 320 154 240" fill="none" stroke={GOLD} strokeWidth="2.4" strokeDasharray="14 9" />
    </svg>
  );
}

export function Mountains({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 330" className={className} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <path d="M0 330 V262 C90 236 150 170 214 92 C224 82 236 82 244 90 C300 168 350 224 420 244 C470 214 520 158 566 112 C574 104 584 104 592 112 C650 190 720 246 800 262 V330Z" fill={INK} />
      <g fill="none" stroke={GOLD} strokeWidth="2.6" strokeLinecap="round">
        <path d="M229 104 C226 150 206 190 176 224 M233 104 C240 150 262 190 296 222 M231 120 C230 170 232 200 236 230" />
        <path d="M579 124 C576 160 560 190 532 218 M583 124 C592 160 612 190 646 218" />
        <path d="M20 284 q40 -14 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t40 0" stroke={RED} />
        <path d="M20 306 q40 -14 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t40 0" />
      </g>
      <g fill={INK}>
        <path d="M330 66 q14 -14 26 0 q12 -14 26 0 q-14 -4 -26 8 q-12 -12 -26 -8Z M400 34 q11 -11 20 0 q9 -11 20 0 q-11 -3 -20 6 q-9 -9 -20 -6Z M452 82 q9 -9 16 0 q7 -9 16 0 q-9 -2 -16 5 q-7 -7 -16 -5Z" />
      </g>
    </svg>
  );
}

/** Blencong: the hanging oil lamp behind the dalang, with a winged body and one flame. */
export function Blencong({ lit, className }: { lit: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 200 210" className={className} aria-hidden="true">
      <path d="M100 0 V92" stroke="#6B3F17" strokeWidth="3" strokeDasharray="6 4" />
      <path d="M100 86 C112 96 124 104 150 96 C172 90 188 98 196 112 C178 108 166 118 158 130 C146 146 124 152 100 152 C76 152 54 146 42 130 C34 118 22 108 4 112 C12 98 28 90 50 96 C76 104 88 96 100 86Z" fill="#7A4A1B" />
      <path d="M100 100 C112 110 130 114 150 108 M100 100 C88 110 70 114 50 108 M66 128 Q100 142 134 128" fill="none" stroke="#D59A45" strokeWidth="3" strokeLinecap="round" />
      <path d="M92 150 H108 L104 164 H96Z" fill="#4A2A10" />
      <g className={lit ? "wk-flame" : undefined} style={{ transformOrigin: "100px 164px", opacity: lit ? 1 : 0.35, transform: lit ? undefined : "scale(0.45)" }}>
        <path d="M100 164 C86 176 88 190 100 208 C112 190 114 176 100 164Z" fill="#FFB02E" transform="rotate(180 100 164) translate(0 -2)" />
        <path d="M100 164 C93 172 94 180 100 192 C106 180 107 172 100 164Z" fill="#FFF3C4" transform="rotate(180 100 164) translate(0 -2)" />
      </g>
    </svg>
  );
}

/** A gong hanging from the frame, drawn as a shadow; the number sits on its boss. */
export function Gong({ children, label, beat, className }: { children: ReactNode; label: string; beat?: number; className?: string }) {
  return (
    <div className={`wk-gong ${className ?? ""}`}>
      <div key={beat} className={beat === undefined ? "wk-gong-body" : "wk-gong-body wk-gong-hit"}>
        <svg viewBox="0 0 200 250" className="block w-full" aria-hidden="true">
          <path d="M66 0 L74 66 M134 0 L126 66" stroke={INK} strokeWidth="4" />
          <circle cx="100" cy="150" r="98" fill={INK} />
          <circle cx="100" cy="150" r="86" fill="none" stroke={GOLD} strokeWidth="4" strokeDasharray="0.1 10" strokeLinecap="round" />
          <circle cx="100" cy="150" r="72" fill="none" stroke={RED} strokeWidth="2.5" />
        </svg>
        <span className="wk-gong-num">{children}</span>
      </div>
      <span className="wk-gong-label">{label}</span>
    </div>
  );
}
