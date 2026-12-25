"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { CursorGlow } from "@/components/motion/cursor-glow";
import { SmoothScroll } from "@/components/motion/smooth-scroll";

/** Smooth wheel scrolling + a faint gold cursor light for the public marketing pages. */
export function PublicMotion() {
  return (
    <>
      <SmoothScroll />
      <CursorGlow color="#B08D57" strength={0.14} size={560} className="z-30" />
    </>
  );
}

/**
 * Rises gently into place and keeps a thin depth offset while scrolling (dashboard preview).
 * Transform-only; static for reduced motion.
 */
export function DepthRise({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 0.5, 1], [36, 0, -24]);
  const rotateX = useTransform(scrollYProgress, [0, 0.45], [6, 0]);
  return (
    <div ref={ref} className={className} style={{ perspective: 1400 }}>
      <motion.div className="motion-reduce:!transform-none" style={{ y, rotateX, transformOrigin: "50% 100%" }}>
        {children}
      </motion.div>
    </div>
  );
}
