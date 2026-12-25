"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

function rgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return `rgba(0,0,0,${a})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * Soft light that trails the mouse (desktop only: hover + fine pointer, no reduced motion).
 * Moves with transform via motion values — no React state per frame. `multiply` on light pages and
 * `screen` on dark ones tints the background without washing out text; pointer-events: none.
 */
export function CursorGlow({
  color,
  dark = false,
  enabled = true,
  size = 520,
  strength = 0.2,
  className = "z-[5]",
  position = "fixed",
}: {
  color: string;
  dark?: boolean;
  enabled?: boolean;
  size?: number;
  strength?: number;
  className?: string;
  position?: "fixed" | "absolute";
}) {
  const [active, setActive] = useState(false);
  const [seen, setSeen] = useState(false);
  const x = useMotionValue(-1000);
  const y = useMotionValue(-1000);
  const sx = useSpring(x, { stiffness: 90, damping: 22, mass: 0.7 });
  const sy = useSpring(y, { stiffness: 90, damping: 22, mass: 0.7 });

  useEffect(() => {
    if (!enabled) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;
    setActive(true);
    let shown = false;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      if (!shown) {
        shown = true;
        sx.jump(e.clientX);
        sy.jump(e.clientY);
        setSeen(true);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [enabled, x, y, sx, sy]);

  if (!active) return null;
  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none left-0 top-0 rounded-full transition-opacity duration-700 ${className}`}
      style={{
        position,
        width: size,
        height: size,
        x: sx,
        y: sy,
        translateX: "-50%",
        translateY: "-50%",
        opacity: seen ? 1 : 0,
        background: `radial-gradient(circle, ${rgba(color, strength)} 0%, ${rgba(color, strength * 0.4)} 32%, ${rgba(color, 0)} 66%)`,
        mixBlendMode: dark ? "screen" : "multiply",
      }}
    />
  );
}
