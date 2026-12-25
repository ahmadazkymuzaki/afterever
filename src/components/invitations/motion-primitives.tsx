"use client";

import type { CSSProperties, ReactNode } from "react";
import {
  AnimatePresence,
  motion,
} from "framer-motion";
import type { MotionProfileConfig } from "@/lib/invitations/motion-engine";
import type { BackdropFocus } from "@/lib/motion/motion-math";
import { RevealGroup, useInsideRevealGroup, type RevealKind } from "@/components/motion/reveal";
import { ParallaxImage } from "@/components/motion/parallax-image";
import { SectionBackdrop } from "@/components/motion/section-backdrop";
import type { ScrollRevealType, TextAnimationType } from "@/lib/invitations/types";

export interface SectionBackdropConfig {
  src?: string | null;
  bg: string;
  text: string;
  accent?: string;
  dim?: number;
  focus?: BackdropFocus;
}

interface MotionSectionProps {
  /** Photo behind the section (v2 only); the section then spans the full width. */
  backdrop?: SectionBackdropConfig | null;
  children: ReactNode;
  reveal: ScrollRevealType;
  profile: MotionProfileConfig;
  className?: string;
  id?: string;
  "data-ea-section"?: string;
}


interface AnimatedHeadingProps {
  text: string;
  mode: TextAnimationType;
  reduced?: boolean;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  style?: CSSProperties;
}


interface MaskedImageRevealProps {
  src: string;
  alt: string;
  reduced?: boolean;
  delay?: number;
  className?: string;
  imgClassName?: string;
  style?: CSSProperties;
  priority?: boolean;
  zoomOnHover?: boolean;
}


export function AnimatedCountdownDigit({
  value,
  color,
  reduced = false,
}: {
  value: number;
  color: string;
  reduced?: boolean;
}) {
  const formatted = String(value).padStart(2, "0");
  if (reduced) {
    return (
      <p className="text-2xl sm:text-3xl font-bold tabular-nums" style={{ color }}>
        {formatted}
      </p>
    );
  }

  return (
    <div className="relative h-9 sm:h-10 overflow-hidden flex items-center justify-center">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={formatted}
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -12, opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="text-2xl sm:text-3xl font-bold tabular-nums"
          style={{ color }}
        >
          {formatted}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

export function GentleFloatingElement({
  children,
  disabled = false,
  className = "",
}: {
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      whileInView={{
        y: [0, -5, 0],
      }}
      viewport={{ once: false, amount: 0.1 }}
      transition={{
        duration: 5.5,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      {children}
    </motion.div>
  );
}


// ---------------------------------------------------------------------------
// Shared reveal / parallax (src/components/motion).
// ---------------------------------------------------------------------------

const REVEAL_KIND_BY_TYPE: Record<ScrollRevealType, RevealKind> = {
  fade: "fade",
  "slide-up": "block",
  "slide-side": "side",
  stagger: "block",
  "image-mask": "scale",
  "text-line": "block",
  parallax: "block",
  scale: "scale",
  "blur-focus": "block",
  timeline: "block",
};

export function MotionSection(props: MotionSectionProps) {
  const { children, reveal, className = "", backdrop, "data-ea-section": dataSection } = props;
  const kind = REVEAL_KIND_BY_TYPE[reveal] ?? "block";
  if (backdrop) {
    return (
      <div data-ea-section={dataSection} className="relative isolate overflow-hidden py-6 sm:py-10">
        <SectionBackdrop {...backdrop} />
        <RevealGroup auto kind={kind} className={`relative z-[1] ${className}`}>
          {children}
        </RevealGroup>
      </div>
    );
  }
  return (
    <RevealGroup auto kind={kind} className={className} data-ea-section={dataSection}>
      {children}
    </RevealGroup>
  );
}

function headingItems(text: string, mode: TextAnimationType): ReactNode {
  if (mode === "letter-reveal" && text.length <= 42) {
    const words = text.split(/(\s+)/);
    return words.map((w, wi) =>
      /^\s+$/.test(w) ? (
        w
      ) : (
        <span key={wi} className="inline-block whitespace-nowrap">
          {Array.from(w).map((ch, ci) => (
            <span key={ci} data-rv="char">
              {ch}
            </span>
          ))}
        </span>
      )
    );
  }
  if (mode === "word-stagger" || mode === "letter-reveal") {
    return text.split(/(\s+)/).map((w, i) =>
      /^\s+$/.test(w) ? w : (
        <span key={i} data-rv="word">
          {w}
        </span>
      )
    );
  }
  if (mode === "line-reveal") {
    return (
      <span className="rv-line-mask">
        <span data-rv="line" className="block">
          {text}
        </span>
      </span>
    );
  }
  return (
    <span data-rv={mode === "tracking-expand" ? "scale" : "fade"} className="inline-block">
      {text}
    </span>
  );
}

/**
 * v2 heading: the visible animated copy is aria-hidden and a visually-hidden copy carries the full
 * text for screen readers. Words never split mid-word; long names wrap normally; descenders and
 * script swashes are not clipped.
 */
export function AnimatedHeading(props: AnimatedHeadingProps) {
  const inGroup = useInsideRevealGroup();
  const { text, mode, reduced = false, as = "h1", className = "", style } = props;
  const Tag = as;
  const heading = reduced ? (
    <Tag className={`[overflow-wrap:anywhere] ${className}`} style={style}>
      {text}
    </Tag>
  ) : (
    <Tag className={`[overflow-wrap:anywhere] ${className}`} style={style}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{headingItems(text, mode)}</span>
    </Tag>
  );
  if (inGroup || reduced) return heading;
  return <RevealGroup className="contents">{heading}</RevealGroup>;
}

/** v2 image: curtain reveal with a slight zoom-out, then a gentle drift inside its frame. */
export function MaskedImageReveal(props: MaskedImageRevealProps & { drift?: number; sizes?: string }) {
  const inGroup = useInsideRevealGroup();
  const { src, alt, className = "", style, priority = false, drift = 0.5, sizes } = props;
  const node = (
    <div data-rv="image" className={`overflow-hidden ${className}`} style={style}>
      <ParallaxImage src={src} alt={alt} sizes={sizes} priority={priority} depth={drift} className="h-full w-full" />
    </div>
  );
  if (inGroup) return node;
  return <RevealGroup className="contents">{node}</RevealGroup>;
}
