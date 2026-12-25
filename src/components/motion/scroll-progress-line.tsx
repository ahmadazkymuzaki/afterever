"use client";

import { useRef, type CSSProperties } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { useMotionScope } from "./motion-scope";

/**
 * A line that fills as its parent scrolls through the viewport (love-story timeline, landing steps).
 * Place inside a `relative` parent; the track stays visible faintly, the fill grows via scaleX/scaleY.
 */
export function ScrollProgressLine({
  color,
  orientation = "vertical",
  className = "",
  trackOpacity = 0.18,
  style,
}: {
  color: string;
  orientation?: "vertical" | "horizontal";
  className?: string;
  trackOpacity?: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollerRef, reduced } = useMotionScope();
  const { scrollYProgress } = useScroll({
    target: ref,
    container: scrollerRef,
    offset: orientation === "vertical" ? ["start 0.85", "end 0.55"] : ["start 0.9", "end 0.6"],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const vertical = orientation === "vertical";

  return (
    <div ref={ref} aria-hidden="true" data-rv-skip="" className={`pointer-events-none ${className}`} style={style}>
      <div className="absolute inset-0 rounded-full" style={{ backgroundColor: color, opacity: trackOpacity }} />
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{
          backgroundColor: color,
          transformOrigin: vertical ? "top" : "left",
          ...(reduced ? {} : vertical ? { scaleY: progress } : { scaleX: progress }),
        }}
      />
    </div>
  );
}
