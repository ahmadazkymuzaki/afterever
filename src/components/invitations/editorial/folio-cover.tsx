"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { FOLIO_EASE, KineticLine, type FolioTokens } from "./folio-primitives";

interface FolioCoverProps {
  tokens: FolioTokens;
  waxColor: string;
  headline: string;
  partner1: string;
  partner2: string;
  initials: [string, string];
  dateShort: string;
  coverUrl: string | null;
  guestPrefix: string;
  guestName?: string | null;
  contained: boolean;
  reduced: boolean;
  onOpen: () => void;
}

/**
 * Full-bleed editorial cover with a pressable wax seal. Tapping the seal cracks it in two,
 * then the whole cover lifts away like a paper curtain (exit animation lives on this root,
 * driven by the parent's <AnimatePresence>).
 */
export function FolioCover({
  tokens,
  waxColor,
  headline,
  partner1,
  partner2,
  initials,
  dateShort,
  coverUrl,
  guestPrefix,
  guestName,
  contained,
  reduced,
  onOpen,
}: FolioCoverProps) {
  const [breaking, setBreaking] = useState(false);

  // Pointer parallax on the photograph (desktop / fine pointers only).
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 60, damping: 20, mass: 0.8 });
  const sy = useSpring(py, { stiffness: 60, damping: 20, mass: 0.8 });
  const photoX = useTransform(sx, (v) => v * -14);
  const photoY = useTransform(sy, (v) => v * -10);

  // Lock page scroll while the cover is up.
  useEffect(() => {
    if (contained) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [contained]);

  const handleOpen = () => {
    if (breaking) return;
    setBreaking(true);
    window.setTimeout(onOpen, reduced ? 0 : 620);
  };

  const ivory = "#F6F1E7";
  const animateText = !reduced;

  return (
    <motion.div
      className={`${contained ? "absolute" : "fixed"} inset-0 z-[70] overflow-hidden @container`}
      style={{ backgroundColor: "#141312", color: ivory, fontFamily: tokens.bodyFont }}
      initial={{ clipPath: "inset(0% 0% 0% 0%)" }}
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.3 } }
          : { clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 1.25, ease: FOLIO_EASE } }
      }
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse") return;
        const rect = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - rect.left) / rect.width - 0.5);
        py.set((e.clientY - rect.top) / rect.height - 0.5);
      }}
    >
      {/* Photograph */}
      {coverUrl && (
        <motion.div className="absolute -inset-6" style={reduced ? undefined : { x: photoX, y: photoY }}>
          <motion.img
            src={coverUrl}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover"
            initial={reduced ? false : { scale: 1.14, opacity: 0 }}
            animate={{ scale: breaking ? 1.06 : 1, opacity: 1 }}
            transition={{ duration: breaking ? 1.2 : 2.8, ease: FOLIO_EASE }}
          />
        </motion.div>
      )}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(20,19,18,0.55) 0%, rgba(20,19,18,0.12) 28%, rgba(20,19,18,0.18) 52%, rgba(20,19,18,0.88) 100%)",
        }}
      />
      <div className="ea-grain-overlay ea-grain-overlay--dark absolute inset-0" />

      {/* Masthead */}
      <motion.header
        className="relative flex items-center justify-between px-6 pt-6 text-[10px] font-medium uppercase tracking-[0.3em] @3xl:px-12 @3xl:pt-10"
        initial={reduced ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: breaking ? 0 : 0.85, y: 0 }}
        transition={{ duration: 1.2, delay: 0.3, ease: FOLIO_EASE }}
      >
        <span>Edisi Pernikahan</span>
        <span className="tabular-nums">{dateShort}</span>
      </motion.header>
      <motion.div
        className="relative mx-6 mt-4 h-px origin-left bg-current opacity-30 @3xl:mx-12"
        initial={reduced ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.6, delay: 0.4, ease: FOLIO_EASE }}
      />

      {/* Title block */}
      <motion.div
        className="absolute inset-x-0 bottom-0 px-6 pb-8 @3xl:px-12 @3xl:pb-14"
        animate={{ opacity: breaking ? 0 : 1, y: breaking ? -16 : 0 }}
        transition={{ duration: 0.6, ease: FOLIO_EASE }}
      >
        <motion.p
          className="flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.32em] opacity-80"
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 0.8 }}
          transition={{ duration: 1, delay: 0.5 }}
        >
          <span className="h-px w-8 bg-current" />
          {headline}
        </motion.p>

        <h1
          className="mt-5 font-light leading-[0.88] tracking-[-0.02em] text-[clamp(3rem,15cqw,7.5rem)]"
          style={{ fontFamily: tokens.headingFont }}
        >
          <KineticLine text={partner1} delay={0.6} animate={animateText} />
          <span className="flex items-baseline gap-4 pl-[14%]">
            <motion.em
              className="font-light"
              style={{ color: tokens.accent }}
              initial={reduced ? false : { opacity: 0, rotate: -8 }}
              animate={{ opacity: 1, rotate: 0 }}
              transition={{ duration: 1.4, delay: 1.0, ease: FOLIO_EASE }}
            >
              &amp;
            </motion.em>
            <KineticLine text={partner2} delay={1.05} animate={animateText} />
          </span>
        </h1>

        <div className="mt-9 flex items-end justify-between gap-6 border-t border-white/20 pt-5">
          <motion.div
            className="min-w-0"
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 1.6, ease: FOLIO_EASE }}
          >
            <p className="text-[10px] font-medium uppercase tracking-[0.26em] opacity-65">{guestPrefix}</p>
            <p
              className="mt-1.5 line-clamp-2 text-2xl leading-tight italic font-light @3xl:text-3xl"
              style={{ fontFamily: tokens.headingFont }}
            >
              {guestName || "Tamu Undangan"}
            </p>
          </motion.div>

          <WaxSealButton
            waxColor={waxColor}
            initials={initials}
            headingFont={tokens.headingFont}
            breaking={breaking}
            reduced={reduced}
            onPress={handleOpen}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}

function WaxSealButton({
  waxColor,
  initials,
  headingFont,
  breaking,
  reduced,
  onPress,
}: {
  waxColor: string;
  initials: [string, string];
  headingFont: string;
  breaking: boolean;
  reduced: boolean;
  onPress: () => void;
}) {
  const seal = (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="ea-wax-shine" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      {/* Irregular poured-wax rim */}
      <path
        d="M50 3c6 0 9 4 14 5s10-1 13 3 3 9 6 13 8 6 9 11-3 9-3 14 4 9 2 14-8 6-11 10-3 10-8 12-9-1-14 1-8 6-13 6-8-4-13-6-11-1-14-5-1-10-5-14-9-6-9-11 4-9 4-14-4-10 0-14 8-4 11-8 3-10 8-12 9 1 13-1 7-5 9-5z"
        fill={waxColor}
      />
      <path
        d="M50 3c6 0 9 4 14 5s10-1 13 3 3 9 6 13 8 6 9 11-3 9-3 14 4 9 2 14-8 6-11 10-3 10-8 12-9-1-14 1-8 6-13 6-8-4-13-6-11-1-14-5-1-10-5-14-9-6-9-11 4-9 4-14-4-10 0-14 8-4 11-8 3-10 8-12 9 1 13-1 7-5 9-5z"
        fill="url(#ea-wax-shine)"
      />
      <circle cx="50" cy="51" r="31" fill="none" stroke="#000" strokeOpacity="0.22" strokeWidth="1.4" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="0.8" />
      <circle cx="50" cy="50" r="26" fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="0.6" strokeDasharray="1.2 2.4" />
      {/* Embossed monogram: dark offset + light face */}
      <text
        x="50"
        y="57.5"
        textAnchor="middle"
        fontFamily={headingFont}
        fontStyle="italic"
        fontSize="22"
        fill="#000"
        fillOpacity="0.28"
      >
        {initials[0]}&amp;{initials[1]}
      </text>
      <text
        x="50"
        y="56.5"
        textAnchor="middle"
        fontFamily={headingFont}
        fontStyle="italic"
        fontSize="22"
        fill="#fff"
        fillOpacity="0.78"
      >
        {initials[0]}&amp;{initials[1]}
      </text>
    </svg>
  );

  return (
    <div className="flex shrink-0 flex-col items-center gap-2.5">
      <motion.button
        type="button"
        onClick={onPress}
        aria-label="Buka undangan"
        disabled={breaking}
        className="relative h-[88px] w-[88px] cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-white/70 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent rounded-full @3xl:h-[108px] @3xl:w-[108px]"
        initial={reduced ? false : { opacity: 0, scale: 0.6, rotate: -20 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        whileHover={reduced || breaking ? undefined : { scale: 1.04, rotate: -3 }}
        whileTap={reduced || breaking ? undefined : { scale: 0.96 }}
        transition={{ duration: 1.2, delay: reduced ? 0 : 1.7, ease: FOLIO_EASE }}
        style={{ filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.45))" }}
      >
        {/* Two halves of the same seal that split apart when pressed */}
        <motion.span
          className="absolute inset-0"
          style={{ clipPath: "polygon(0 0, 54% 0, 46% 38%, 55% 62%, 47% 100%, 0 100%)" }}
          animate={breaking ? { x: -22, y: 10, rotate: -18, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.7, ease: FOLIO_EASE }}
        >
          {seal}
        </motion.span>
        <motion.span
          className="absolute inset-0"
          style={{ clipPath: "polygon(54% 0, 100% 0, 100% 100%, 47% 100%, 55% 62%, 46% 38%)" }}
          animate={breaking ? { x: 22, y: 14, rotate: 16, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.7, ease: FOLIO_EASE }}
        >
          {seal}
        </motion.span>
      </motion.button>
      <motion.span
        className="text-[10px] font-medium uppercase tracking-[0.28em]"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: breaking ? 0 : [0.55, 1, 0.55] }}
        transition={
          breaking || reduced
            ? { duration: 0.3 }
            : { duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 2.4 }
        }
      >
        Buka Undangan
      </motion.span>
    </div>
  );
}
