"use client";

import { useMemo, useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { buildSrcSet } from "@/lib/media/image-variants";
import { minOverlayAlpha, type BackdropFocus } from "@/lib/motion/motion-math";
import { FOCUS_POSITION } from "./parallax-image";
import { useMotionScope } from "./motion-scope";

function rgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return `rgba(0,0,0,${a})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * Photo behind a section title: taller than its frame (114%), drifts slower than the content, and a
 * veil in the template background colour fades it into the neighbouring sections at top and bottom.
 *
 * The veil strength is never below what keeps `text` at 4.5:1 on any photo. The wrapper carries
 * `mask-image: linear-gradient(#000,#000)` so the transformed photo and the veil are composited as
 * one layer — without it Chrome can leave a 1px light seam at the edges.
 *
 * Without a photo it draws a soft palette gradient instead. Place inside a `relative` parent; content
 * siblings need `relative` (z-index above 0).
 */
export function SectionBackdrop({
  src,
  srcSet,
  sizes = "100vw",
  bg,
  text,
  accent,
  dim = 0.45,
  focus = "center",
  priority = false,
  depth = 1,
  minVeil = 0.6,
}: {
  src?: string | null;
  srcSet?: string;
  sizes?: string;
  bg: string;
  text: string;
  accent?: string;
  /** Veil opacity requested by the couple/template (0..1); raised if needed for contrast. */
  dim?: number;
  focus?: BackdropFocus;
  priority?: boolean;
  depth?: number;
  /** Floor for the veil behind running text (hero titles sit directly on the photo: 0.7). */
  minVeil?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const scope = useMotionScope();
  const travel = scope.reduced ? 0 : Math.min(6, 6 * scope.depth * depth);
  const { scrollYProgress } = useScroll({
    target: ref,
    container: scope.scrollerRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [`${-travel}%`, `${travel}%`]);

  const veil = useMemo(() => {
    // Behind running text the photo stays a mood, not a picture: at least 60% veil, more if contrast needs it.
    const a = Math.min(0.94, Math.max(dim + 0.15, minVeil, minOverlayAlpha(bg, text)));
    return `linear-gradient(180deg, ${bg} 0%, ${rgba(bg, a)} 20%, ${rgba(bg, a)} 78%, ${bg} 100%)`;
  }, [bg, text, dim, minVeil]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      style={{ maskImage: "linear-gradient(#000, #000)", WebkitMaskImage: "linear-gradient(#000, #000)" }}
    >
      {src ? (
        <motion.div className="absolute inset-x-0 -top-[7%] h-[114%] will-change-transform" style={travel ? { y } : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            srcSet={srcSet ?? buildSrcSet(src)}
            sizes={sizes}
            alt=""
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover"
            style={{ objectPosition: FOCUS_POSITION[focus] }}
          />
        </motion.div>
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(60% 50% at 20% 30%, ${rgba(accent ?? text, 0.12)}, transparent 70%), radial-gradient(50% 45% at 80% 70%, ${rgba(accent ?? text, 0.09)}, transparent 70%)`,
          }}
        />
      )}
      {/* Veil overshoots by 1px so a sub-pixel gap can never show a light line. */}
      <div className="absolute -inset-px" style={{ background: src ? veil : `linear-gradient(180deg, ${bg}, transparent 25%, transparent 75%, ${bg})` }} />
    </div>
  );
}
