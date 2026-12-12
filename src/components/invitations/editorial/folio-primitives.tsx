"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { motion, useScroll, useTransform } from "framer-motion";

/** Weighted editorial easing used everywhere in the Folio theme. */
export const FOLIO_EASE = [0.22, 1, 0.36, 1] as const;

export interface FolioTokens {
  paper: string;
  paperDeep: string;
  ink: string;
  muted: string;
  accent: string;
  hairline: string;
  hairlineStrong: string;
  headingFont: string;
  bodyFont: string;
  isDark: boolean;
}

interface FolioContextValue {
  /** Scroll container when rendered inside the studio preview frame; undefined = window. */
  scrollerRef?: RefObject<HTMLDivElement | null>;
  reduced: boolean;
  /** Scroll-linked depth movement (studio toggle "Parallax"); reveals still play when false. */
  parallax: boolean;
  tokens: FolioTokens;
}

export const FolioContext = createContext<FolioContextValue | null>(null);

export function useFolio(): FolioContextValue {
  const ctx = useContext(FolioContext);
  if (!ctx) throw new Error("useFolio must be used inside <FolioContext.Provider>");
  return ctx;
}

/** Fades and lifts content into place once it enters the viewport. */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className,
  style,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  as?: "div" | "section" | "li" | "article" | "p" | "header" | "footer";
}) {
  const { reduced, scrollerRef } = useFolio();
  const MotionTag = motion[as];
  if (reduced) {
    const Tag = as;
    return (
      <Tag className={className} style={style}>
        {children}
      </Tag>
    );
  }
  return (
    <MotionTag
      className={className}
      style={style}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2, root: scrollerRef }}
      transition={{ duration: 1.1, delay, ease: FOLIO_EASE }}
    >
      {children}
    </MotionTag>
  );
}

/** Moves children vertically relative to scroll, creating depth between layers. */
export function Parallax({
  children,
  distance = 60,
  className,
  style,
}: {
  children: ReactNode;
  /** Total travel in px across the element's pass through the viewport. Negative = moves against scroll. */
  distance?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const { reduced, parallax, scrollerRef } = useFolio();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    container: scrollerRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [distance / 2, -distance / 2]);
  const still = reduced || !parallax;
  return (
    <motion.div ref={ref} className={className} style={still ? style : { ...style, y }}>
      {children}
    </motion.div>
  );
}

/**
 * Photograph that unveils with a clip-path wipe, then drifts subtly inside its frame
 * as the guest scrolls (inner parallax). Lazy-loads and fades in once decoded.
 */
export function FolioImage({
  src,
  alt,
  className,
  frameStyle,
  direction = "up",
  delay = 0,
  drift = 40,
  priority = false,
  sizes,
}: {
  src: string;
  alt: string;
  className?: string;
  frameStyle?: CSSProperties;
  direction?: "up" | "left" | "right";
  delay?: number;
  drift?: number;
  priority?: boolean;
  sizes?: string;
}) {
  const { reduced, parallax, scrollerRef, tokens } = useFolio();
  const ref = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { scrollYProgress } = useScroll({
    target: ref,
    container: scrollerRef,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-drift / 2, drift / 2]);

  const hidden =
    direction === "left"
      ? "inset(0% 100% 0% 0%)"
      : direction === "right"
        ? "inset(0% 0% 0% 100%)"
        : "inset(100% 0% 0% 0%)";

  return (
    // The observer sits on an unclipped wrapper: Chrome's IntersectionObserver honours clip-path,
    // so a fully clipped element would never be reported as visible.
    <motion.div
      ref={ref}
      className={`relative ${className ?? ""}`}
      style={frameStyle}
      initial={reduced ? false : "hidden"}
      whileInView={reduced ? undefined : "shown"}
      viewport={{ once: true, amount: 0.15, root: scrollerRef }}
    >
      <motion.div
        className="absolute inset-0 overflow-hidden"
        style={{ backgroundColor: tokens.paperDeep }}
        variants={{
          hidden: { clipPath: hidden },
          shown: { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 1.4, delay, ease: FOLIO_EASE } },
        }}
      >
      <motion.div
        className="absolute inset-x-0 -top-[8%] h-[116%]"
        style={reduced || !parallax ? undefined : { y }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          sizes={sizes}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          ref={(el) => {
            // Cached images may finish before React attaches onLoad.
            if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true);
          }}
          onLoad={() => setLoaded(true)}
          className="h-full w-full object-cover transition-[opacity,transform] duration-[1200ms]"
          style={{
            opacity: loaded ? 1 : 0,
            transform: loaded ? "scale(1)" : "scale(1.05)",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      </motion.div>
      </motion.div>
    </motion.div>
  );
}

/** Splits text into letters that rise out of a masked line. */
export function KineticLine({
  text,
  className,
  style,
  delay = 0,
  stagger = 0.035,
  animate = true,
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  stagger?: number;
  /** When false the line renders static (reduced motion or before trigger). */
  animate?: boolean;
}) {
  if (!animate) {
    return (
      <span className={`block ${className ?? ""}`} style={style}>
        {text}
      </span>
    );
  }
  const words = text.split(" ");
  let letterIndex = 0;
  return (
    <span className={`block ${className ?? ""}`} style={style} aria-label={text}>
      {words.map((word, wi) => (
        <span key={`${word}-${wi}`} className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em]" aria-hidden="true">
          {[...word].map((ch) => {
            const i = letterIndex++;
            return (
              <motion.span
                key={i}
                className="inline-block"
                initial={{ y: "110%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 1.1, delay: delay + i * stagger, ease: FOLIO_EASE }}
              >
                {ch}
              </motion.span>
            );
          })}
          {wi < words.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </span>
  );
}

/** Magazine-style section opener: folio number, hairline rule, kicker, then headline. */
export function SectionHead({
  index,
  kicker,
  title,
  italic,
  align = "left",
  className,
}: {
  index: string;
  kicker: string;
  title: string;
  /** Optional trailing italic phrase set in the accent tone. */
  italic?: string;
  align?: "left" | "right";
  className?: string;
}) {
  const { tokens } = useFolio();
  return (
    <Reveal className={className}>
      <div className={`flex items-center gap-4 ${align === "right" ? "flex-row-reverse" : ""}`}>
        <span className="text-[11px] font-medium tabular-nums tracking-[0.2em]" style={{ color: tokens.muted }}>
          {index}
        </span>
        <span className="h-px flex-1" style={{ backgroundColor: tokens.hairline }} />
        <span className="text-[10px] font-medium uppercase tracking-[0.28em]" style={{ color: tokens.muted }}>
          {kicker}
        </span>
      </div>
      <h2
        className={`mt-6 text-[2.5rem] leading-[0.95] font-light tracking-[-0.01em] @3xl:text-[3.5rem] ${
          align === "right" ? "text-right" : ""
        }`}
        style={{ fontFamily: tokens.headingFont }}
      >
        {title}
        {italic && (
          <>
            {" "}
            <em className="font-light" style={{ color: tokens.accent }}>
              {italic}
            </em>
          </>
        )}
      </h2>
    </Reveal>
  );
}

/** Tracked uppercase micro label. */
export function Label({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const { tokens } = useFolio();
  return (
    <span
      className={`block text-[10px] font-medium uppercase tracking-[0.24em] ${className ?? ""}`}
      style={{ color: tokens.muted, ...style }}
    >
      {children}
    </span>
  );
}
