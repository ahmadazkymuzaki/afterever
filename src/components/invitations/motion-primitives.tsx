"use client";

import type { CSSProperties, ReactNode } from "react";
import { useRef } from "react";
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from "framer-motion";
import type { MotionProfileConfig } from "@/lib/invitations/motion-engine";
import type { ScrollRevealType, TextAnimationType } from "@/lib/invitations/types";

interface MotionSectionProps {
  children: ReactNode;
  reveal: ScrollRevealType;
  profile: MotionProfileConfig;
  className?: string;
  id?: string;
  "data-ea-section"?: string;
}

export function MotionSection({
  children,
  reveal,
  profile,
  className = "",
  "data-ea-section": dataSection,
}: MotionSectionProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const parallaxOffset = useTransform(
    scrollYProgress,
    [0, 1],
    [profile.parallaxStrength, -profile.parallaxStrength]
  );

  if (profile.reduced) {
    return (
      <div data-ea-section={dataSection} className={className}>
        {children}
      </div>
    );
  }

  if (reveal === "parallax" && profile.parallaxStrength > 0) {
    return (
      <motion.div
        ref={ref}
        data-ea-section={dataSection}
        className={className}
        style={{ y: parallaxOffset }}
        initial={{ opacity: 0.9 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: profile.duration, ease: profile.ease }}
      >
        {children}
      </motion.div>
    );
  }

  const variants: Record<
    ScrollRevealType,
    { initial: Record<string, unknown>; target: Record<string, unknown> }
  > = {
    fade: {
      initial: { opacity: 0, y: 10 },
      target: { opacity: 1, y: 0 },
    },
    "slide-up": {
      initial: { opacity: 0, y: 24 },
      target: { opacity: 1, y: 0 },
    },
    "slide-side": {
      initial: { opacity: 0, x: -22 },
      target: { opacity: 1, x: 0 },
    },
    stagger: {
      initial: { opacity: 0, y: 18 },
      target: { opacity: 1, y: 0 },
    },
    "image-mask": {
      initial: { opacity: 0, scale: 0.97 },
      target: { opacity: 1, scale: 1 },
    },
    "text-line": {
      initial: { opacity: 0, y: 14 },
      target: { opacity: 1, y: 0 },
    },
    parallax: {
      initial: { opacity: 0, y: 20 },
      target: { opacity: 1, y: 0 },
    },
    scale: {
      initial: { opacity: 0, scale: 0.94 },
      target: { opacity: 1, scale: 1 },
    },
    "blur-focus": {
      initial: { opacity: 0, filter: "blur(6px)", y: 12 },
      target: { opacity: 1, filter: "blur(0px)", y: 0 },
    },
    timeline: {
      initial: { opacity: 0, y: 18 },
      target: { opacity: 1, y: 0 },
    },
  };

  const chosen = variants[reveal] ?? variants.fade;

  return (
    <motion.div
      ref={ref}
      data-ea-section={dataSection}
      className={className}
      initial={chosen.initial as never}
      whileInView={chosen.target as never}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: profile.duration, ease: profile.ease }}
    >
      {children}
    </motion.div>
  );
}

interface AnimatedHeadingProps {
  text: string;
  mode: TextAnimationType;
  reduced?: boolean;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  style?: CSSProperties;
}

export function AnimatedHeading({
  text,
  mode,
  reduced = false,
  as = "h1",
  className = "",
  style,
}: AnimatedHeadingProps) {
  const Tag = as;

  if (reduced) {
    return (
      <Tag className={className} style={style}>
        {text}
      </Tag>
    );
  }

  if (mode === "tracking-expand") {
    return (
      <motion.div
        initial={{ opacity: 0, letterSpacing: "0.06em", y: 8 }}
        whileInView={{ opacity: 1, letterSpacing: "0em", y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      >
        <Tag className={className} style={style}>
          {text}
        </Tag>
      </motion.div>
    );
  }

  if (mode === "letter-reveal" && text.length <= 42) {
    const chars = Array.from(text);
    return (
      <Tag className={className} style={style} aria-label={text}>
        <span aria-hidden="true">
          {chars.map((ch, idx) => (
            <motion.span
              key={`${idx}-${ch}`}
              className="inline-block"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.42,
                delay: Math.min(idx * 0.018, 0.45),
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {ch === " " ? "\u00A0" : ch}
            </motion.span>
          ))}
        </span>
      </Tag>
    );
  }

  if (mode === "word-stagger" || mode === "letter-reveal") {
    const words = text.split(/\s+/).filter(Boolean);
    return (
      <Tag className={className} style={style} aria-label={text}>
        <span aria-hidden="true" className="inline-flex flex-wrap justify-center gap-x-[0.26em]">
          {words.map((word, idx) => (
            <motion.span
              key={`${idx}-${word}`}
              className="inline-block"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.5,
                delay: Math.min(idx * 0.07, 0.42),
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {word}
            </motion.span>
          ))}
        </span>
      </Tag>
    );
  }

  if (mode === "line-reveal") {
    return (
      <div className="overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: "100%" }}
          whileInView={{ opacity: 1, y: "0%" }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <Tag className={className} style={style}>
            {text}
          </Tag>
        </motion.div>
      </div>
    );
  }

  // "elegant-fade" fallback
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
    >
      <Tag className={className} style={style}>
        {text}
      </Tag>
    </motion.div>
  );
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

export function MaskedImageReveal({
  src,
  alt,
  reduced = false,
  delay = 0,
  className = "",
  imgClassName = "h-full w-full object-cover",
  style,
  priority = false,
  zoomOnHover = true,
}: MaskedImageRevealProps) {
  if (reduced) {
    return (
      <div className={`overflow-hidden ${className}`} style={style}>
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <motion.div
      className={`overflow-hidden ${className}`}
      style={style}
      initial={{ opacity: 0, clipPath: "inset(8% 4% 8% 4% round 12px)" }}
      whileInView={{ opacity: 1, clipPath: "inset(0% 0% 0% 0% round 0px)" }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.78, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={`${imgClassName} ${zoomOnHover ? "transition-transform duration-700 hover:scale-[1.04]" : ""}`}
        initial={{ scale: 1.07 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
      />
    </motion.div>
  );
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
