"use client";

import { createContext, useContext, type ReactNode, type RefObject } from "react";
import { MOTION_EASE } from "@/lib/motion/motion-math";

export interface MotionScopeValue {
  /** Scroll container when content scrolls inside an element (Studio preview); undefined = window. */
  scrollerRef?: RefObject<HTMLElement | null>;
  /** Reveals wait until this is true (e.g. invitation opened past its opening screen). */
  ready: boolean;
  reduced: boolean;
  /** Parallax depth 0..1; 0 = static. */
  depth: number;
  revealY: number;
  stagger: number;
  duration: number;
  ease: [number, number, number, number];
}

export const DEFAULT_MOTION_SCOPE: MotionScopeValue = {
  ready: true,
  reduced: false,
  depth: 0.6,
  revealY: 24,
  stagger: 0.08,
  duration: 0.8,
  ease: MOTION_EASE,
};

const MotionScopeContext = createContext<MotionScopeValue>(DEFAULT_MOTION_SCOPE);

export function MotionScope({ value, children }: { value: Partial<MotionScopeValue>; children: ReactNode }) {
  const parent = useContext(MotionScopeContext);
  return <MotionScopeContext.Provider value={{ ...parent, ...value }}>{children}</MotionScopeContext.Provider>;
}

export function useMotionScope() {
  return useContext(MotionScopeContext);
}
