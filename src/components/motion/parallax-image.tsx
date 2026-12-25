"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { buildSrcSet } from "@/lib/media/image-variants";
import type { BackdropFocus } from "@/lib/motion/motion-math";
import { useMotionScope } from "./motion-scope";

/** Max travel of the inner layer, in % of its own height. The layer is 114% tall and starts at -7%,
 * so ±6% (≈ ±6.8% of the frame) can never expose an edge. */
const MAX_TRAVEL = 6;

export const FOCUS_POSITION: Record<BackdropFocus, string> = {
  top: "50% 20%",
  center: "50% 50%",
  bottom: "50% 80%",
};

/**
 * Photo that drifts slowly inside an overflow-hidden frame as the page scrolls.
 * `fit="contain"` (UI screenshots) shows the whole image and never moves.
 * The frame needs a size (className with height/aspect, or absolute inset).
 */
export function ParallaxImage({
  src,
  srcSet,
  sizes,
  alt,
  className = "",
  imgClassName = "",
  style,
  fit = "cover",
  focus = "center",
  depth = 1,
  priority = false,
  width,
  height,
  reveal = false,
  children,
}: {
  src: string;
  srcSet?: string;
  sizes?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  style?: CSSProperties;
  fit?: "cover" | "contain";
  focus?: BackdropFocus;
  /** Multiplier on the scope depth (0..1). */
  depth?: number;
  priority?: boolean;
  width?: number;
  height?: number;
  /** Curtain reveal with a slight zoom-out when it enters (inside a RevealGroup). */
  reveal?: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const scope = useMotionScope();
  const travel = fit === "contain" || scope.reduced ? 0 : Math.min(MAX_TRAVEL, MAX_TRAVEL * scope.depth * depth);
  const { scrollYProgress } = useScroll({
    target: ref,
    container: scope.scrollerRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [`${-travel}%`, `${travel}%`]);

  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={srcSet ?? buildSrcSet(src)}
      sizes={sizes}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      draggable={false}
      className={`h-full w-full ${fit === "contain" ? "object-contain" : "object-cover"} ${imgClassName}`}
      style={{ objectPosition: FOCUS_POSITION[focus] }}
    />
  );

  return (
    <div ref={ref} data-rv={reveal ? "image" : undefined} className={`relative overflow-hidden ${className}`} style={style}>
      {travel > 0 ? (
        <motion.div className="absolute inset-x-0 -top-[7%] h-[114%] will-change-transform" style={{ y }}>
          {img}
        </motion.div>
      ) : (
        <div className="absolute inset-0">{img}</div>
      )}
      {children}
    </div>
  );
}
