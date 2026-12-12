"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Disc3, MailOpen, Sparkles, Stars } from "lucide-react";
import type {
  OpeningAnimationType,
  StudioCustomization,
  TemplateDefinition,
  TextAnimationType,
} from "@/lib/invitations/types";
import { hexWithAlpha, resolveFontFamilyCss } from "@/lib/invitations/types";
import { AnimatedHeading } from "./motion-primitives";
import { CornerOrnament, SectionDivider } from "./template-ornaments";

interface OpeningScreenProps {
  template: TemplateDefinition;
  openingType: OpeningAnimationType;
  studioConfig: StudioCustomization;
  headline: string;
  coupleNames: string;
  dateText: string;
  coverImageUrl: string | null;
  guestName?: string | null;
  musicEnabled: boolean;
  musicTitle?: string | null;
  textAnimation?: TextAnimationType;
  reducedMotion?: boolean;
  contained?: boolean;
  onOpen: (withMusic: boolean) => void;
}

export function InvitationOpeningScreen({
  template,
  openingType,
  studioConfig,
  headline,
  coupleNames,
  dateText,
  coverImageUrl,
  guestName,
  musicEnabled,
  musicTitle,
  textAnimation = "word-stagger",
  reducedMotion: reducedMotionProp,
  contained = false,
  onOpen,
}: OpeningScreenProps) {
  const [animatingOut, setAnimatingOut] = useState(false);
  const osReduced = useReducedMotion();
  const isReduced =
    reducedMotionProp ??
    (studioConfig.reducedMotion === "always" ||
      (studioConfig.reducedMotion !== "off" && Boolean(osReduced)));

  const primary = studioConfig.buttonColor || template.palette.primary;
  const secondary = studioConfig.secondaryColor || template.palette.secondary;
  const bg = template.palette.background;
  const text = studioConfig.textColor || template.palette.text;
  const buttonText = template.palette.buttonText;
  const headingFont = resolveFontFamilyCss(template.typography.headingFont, "heading");
  const bodyFont = resolveFontFamilyCss(template.typography.bodyFont, "body");

  const isNatureOpening =
    openingType === "sunrise-reveal" ||
    openingType === "mountain-gate" ||
    openingType === "adventure-journal" ||
    openingType === "cinematic-fade" ||
    openingType === "floating-photo-reveal" ||
    openingType === "layered-paper-opening";

  const resolvedBgPhoto = coverImageUrl || template.heroPhotoUrl || null;

  const triggerOpen = (withMusic: boolean, instant = false) => {
    if (instant || isReduced) {
      onOpen(withMusic);
      return;
    }
    setAnimatingOut(true);
    window.setTimeout(() => {
      onOpen(withMusic);
    }, 480);
  };

  const positionClass = contained ? "absolute inset-0 z-40" : "fixed inset-0 z-50";

  return (
    <div
      className={`${positionClass} flex items-center justify-center overflow-hidden p-4 transition-all duration-500 ${
        animatingOut ? "pointer-events-none opacity-0 scale-[1.03]" : "opacity-100 scale-100"
      }`}
      style={{
        backgroundColor: bg,
        color: text,
        fontFamily: bodyFont,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Pembuka Undangan Digital"
    >
      {/* Background Cover Photo & Atmospheric Overlay */}
      {resolvedBgPhoto && (
        <div
          className="absolute inset-0 bg-cover bg-center transition-transform duration-700"
          style={{
            backgroundImage: `url(${resolvedBgPhoto})`,
            transform: animatingOut ? "scale(1.06)" : "scale(1)",
            opacity: isNatureOpening ? (template.isDark ? 0.62 : 0.48) : template.isDark ? 0.34 : 0.2,
          }}
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background: isNatureOpening
            ? `linear-gradient(180deg, ${hexWithAlpha(bg, template.isDark ? 0.45 : 0.32)} 0%, ${hexWithAlpha(bg, template.isDark ? 0.68 : 0.56)} 52%, ${hexWithAlpha(bg, 0.9)} 100%)`
            : template.isDark
              ? `radial-gradient(circle at center, ${hexWithAlpha(bg, 0.55)} 0%, ${hexWithAlpha(bg, 0.94)} 82%)`
              : `radial-gradient(circle at center, ${hexWithAlpha(bg, 0.72)} 0%, ${hexWithAlpha(bg, 0.96)} 82%)`,
        }}
      />

      {/* Sunrise horizon ambient warmth */}
      {openingType === "sunrise-reveal" && (
        <div
          aria-hidden="true"
          className="ea-animate-sunrise pointer-events-none absolute inset-x-0 bottom-0 h-1/2"
          style={{
            background: `radial-gradient(ellipse at 50% 95%, ${hexWithAlpha(secondary, 0.36)}, transparent 68%)`,
          }}
        />
      )}

      {/* Starfield constellation reveal veil */}
      {openingType === "starfield-reveal" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${hexWithAlpha(primary, 0.16)}, transparent 45%), radial-gradient(circle at 75% 70%, ${hexWithAlpha(secondary, 0.18)}, transparent 50%)`,
            opacity: animatingOut ? 0 : 1,
          }}
        />
      )}

      {/* Watercolor pigment bloom reveal */}
      {openingType === "watercolor-reveal" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-transform duration-700"
          style={{
            background: `radial-gradient(ellipse at 20% 20%, ${hexWithAlpha(secondary, 0.28)}, transparent 52%), radial-gradient(ellipse at 82% 78%, ${hexWithAlpha(primary, 0.2)}, transparent 54%)`,
            transform: animatingOut ? "scale(1.14)" : "scale(1)",
            opacity: animatingOut ? 0 : 1,
          }}
        />
      )}

      {/* Luxury double-hairline frame reveal */}
      {openingType === "luxury-frame-reveal" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 sm:inset-8 rounded-3xl border transition-all duration-500"
          style={{
            borderColor: hexWithAlpha(primary, 0.42),
            boxShadow: `inset 0 0 0 8px transparent, inset 0 0 0 9px ${hexWithAlpha(secondary, 0.25)}`,
            transform: animatingOut ? "scale(1.06)" : "scale(1)",
            opacity: animatingOut ? 0 : 1,
          }}
        />
      )}

      {/* Opening-Specific Animated Doors / Curtains / Envelope */}
      {(openingType === "curtain-reveal" || openingType === "mountain-gate") && (
        <>
          <div
            className="absolute inset-y-0 left-0 w-1/2 transition-transform duration-500 ease-in-out"
            style={{
              background: `linear-gradient(90deg, ${bg}, ${hexWithAlpha(primary, 0.25)})`,
              transform: animatingOut ? "translateX(-100%)" : "translateX(0)",
              borderRight: `1px solid ${hexWithAlpha(primary, 0.35)}`,
            }}
          />
          <div
            className="absolute inset-y-0 right-0 w-1/2 transition-transform duration-500 ease-in-out"
            style={{
              background: `linear-gradient(-90deg, ${bg}, ${hexWithAlpha(primary, 0.25)})`,
              transform: animatingOut ? "translateX(100%)" : "translateX(0)",
              borderLeft: `1px solid ${hexWithAlpha(primary, 0.35)}`,
            }}
          />
        </>
      )}

      {(openingType === "3d-door" || openingType === "royal-gate") && (
        <div className="ea-perspective-1200 pointer-events-none absolute inset-0 flex">
          <div
            className="ea-preserve-3d h-full w-1/2 origin-left transition-transform duration-500"
            style={{
              backgroundColor: hexWithAlpha(bg, 0.65),
              borderRight: `2px solid ${hexWithAlpha(primary, 0.4)}`,
              transform: animatingOut ? "rotateY(-75deg)" : "rotateY(0deg)",
            }}
          />
          <div
            className="ea-preserve-3d h-full w-1/2 origin-right transition-transform duration-500"
            style={{
              backgroundColor: hexWithAlpha(bg, 0.65),
              borderLeft: `2px solid ${hexWithAlpha(primary, 0.4)}`,
              transform: animatingOut ? "rotateY(75deg)" : "rotateY(0deg)",
            }}
          />
        </div>
      )}

      {openingType === "cinematic-reveal" && (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-8 sm:h-12 transition-transform duration-500"
            style={{
              backgroundColor: "#050507",
              transform: animatingOut ? "translateY(-100%)" : "translateY(0)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 sm:h-12 transition-transform duration-500"
            style={{
              backgroundColor: "#050507",
              transform: animatingOut ? "translateY(100%)" : "translateY(0)",
            }}
          />
        </>
      )}

      {/* Corner Ornaments */}
      <CornerOrnament
        pack={template.ornamentPack}
        color={primary}
        secondaryColor={secondary}
        level={studioConfig.decorationStyle}
        position="top-left"
        className="absolute top-3 left-3"
      />
      <CornerOrnament
        pack={template.ornamentPack}
        color={primary}
        secondaryColor={secondary}
        level={studioConfig.decorationStyle}
        position="top-right"
        className="absolute top-3 right-3"
      />
      <CornerOrnament
        pack={template.ornamentPack}
        color={primary}
        secondaryColor={secondary}
        level={studioConfig.decorationStyle}
        position="bottom-left"
        className="absolute bottom-3 left-3"
      />
      <CornerOrnament
        pack={template.ornamentPack}
        color={primary}
        secondaryColor={secondary}
        level={studioConfig.decorationStyle}
        position="bottom-right"
        className="absolute bottom-3 right-3"
      />

      {/* Central Opening Card */}
      <div
        className={`relative z-10 w-full max-w-md rounded-3xl px-6 py-7 sm:px-8 sm:py-9 text-center transition-all duration-500 ${
          isNatureOpening ? "ea-shadow-float ea-paper-grain" : "shadow-2xl"
        } ${
          openingType === "glass-reveal" || openingType === "floating-photo-reveal"
            ? "backdrop-blur-xl"
            : "backdrop-blur-md"
        }`}
        style={{
          backgroundColor:
            openingType === "glass-reveal" || openingType === "floating-photo-reveal"
              ? hexWithAlpha(template.palette.surface, 0.78)
              : hexWithAlpha(template.palette.surface, isNatureOpening ? 0.92 : 0.9),
          border: `1px solid ${hexWithAlpha(primary, isNatureOpening ? 0.22 : 0.35)}`,
          transform:
            openingType === "book-opening" && animatingOut
              ? "perspective(1000px) rotateY(-45deg) scale(0.92)"
              : (openingType === "paper-unfold" || openingType === "layered-paper-opening") && animatingOut
                ? "scaleY(0.88) translateY(-8px)"
                : openingType === "cinematic-fade" && animatingOut
                  ? "scale(1.02)"
                  : "none",
        }}
      >
        {isNatureOpening && template.destinationMeta && (
          <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.26em] opacity-75">
            {template.destinationMeta.elevationOrFeature} • {template.destinationMeta.coordinates}
          </p>
        )}

        {/* Adventure Journal Badge */}
        {openingType === "adventure-journal" && (
          <div
            className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em]"
            style={{
              backgroundColor: hexWithAlpha(primary, 0.1),
              color: primary,
              border: `1px solid ${hexWithAlpha(primary, 0.22)}`,
            }}
          >
            Journal of Two Souls
          </div>
        )}
        {/* Pixel World Badge */}
        {openingType === "pixel-world" && (
          <div
            className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-widest"
            style={{
              backgroundColor: hexWithAlpha(primary, 0.16),
              color: primary,
              border: `1px dashed ${hexWithAlpha(primary, 0.5)}`,
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Interactive Village Edition
          </div>
        )}

        {/* Envelope Wax Seal Accent */}
        {openingType === "envelope-opening" && (
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full shadow-md"
            style={{ backgroundColor: primary, color: buttonText }}
          >
            <MailOpen className="h-5 w-5" />
          </div>
        )}

        {openingType === "book-opening" && (
          <div
            className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl"
            style={{
              backgroundColor: hexWithAlpha(primary, 0.15),
              color: primary,
            }}
          >
            <BookOpen className="h-5 w-5" />
          </div>
        )}

        {/* Starfield & Vintage Postcard accents */}
        {openingType === "starfield-reveal" && (
          <div
            className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em]"
            style={{ backgroundColor: hexWithAlpha(primary, 0.14), color: primary }}
          >
            <Stars className="h-3.5 w-3.5" />
            Written In The Stars
          </div>
        )}

        {openingType === "vintage-postcard-opening" && (
          <div className="mb-3 flex items-center justify-between border-b border-dashed pb-2 text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ borderColor: hexWithAlpha(primary, 0.35), color: primary }}>
            <span>Airmail Invitation</span>
            <span className="rounded border px-1.5 py-0.5 border-dotted">POSTMARKED</span>
          </div>
        )}

        {/* Primary Editorial Framed Landscape / Circular Portrait */}
        {resolvedBgPhoto && (
          <motion.div
            initial={isReduced ? false : { opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className={
              isNatureOpening
                ? "ea-shadow-photo mx-auto mb-5 h-36 w-full overflow-hidden rounded-2xl border"
                : "mx-auto mb-4 h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-full border-2 shadow-md"
            }
            style={{ borderColor: hexWithAlpha(primary, isNatureOpening ? 0.28 : 0.55) }}
          >
            <img
              src={resolvedBgPhoto}
              alt={coupleNames}
              className="h-full w-full object-cover"
            />
          </motion.div>
        )}

        <p
          className="text-[11px] font-semibold uppercase tracking-[0.26em]"
          style={{ color: primary }}
        >
          {headline}
        </p>

        <AnimatedHeading
          text={coupleNames}
          mode={textAnimation}
          reduced={isReduced}
          as="h1"
          className="mt-2 text-3xl sm:text-4xl font-semibold leading-tight"
          style={{ fontFamily: headingFont }}
        />

        {dateText && (
          <p className="mt-1.5 text-xs sm:text-sm opacity-80">{dateText}</p>
        )}

        <SectionDivider
          pack={template.ornamentPack}
          color={primary}
          secondaryColor={secondary}
          level={studioConfig.decorationStyle}
          className="my-2"
        />

        {/* Personalized Guest Greeting */}
        <motion.div
          initial={isReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="mt-2 rounded-2xl px-4 py-3 text-xs sm:text-sm"
          style={{
            backgroundColor: hexWithAlpha(primary, 0.08),
            border: `1px solid ${hexWithAlpha(primary, 0.2)}`,
          }}
        >
          <p className="opacity-75 text-[11px]">{studioConfig.guestGreetingPrefix}</p>
          <p className="mt-0.5 text-sm sm:text-base font-semibold">
            {guestName || "Bapak/Ibu/Sahabat Terkasih"}
          </p>
        </motion.div>

        {/* Music Indicator */}
        {musicEnabled && (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] opacity-75">
            <Disc3 className="h-3.5 w-3.5 animate-spin" style={{ animationDuration: "5s" }} />
            <span className="truncate max-w-[220px]">
              {musicTitle || "Musik latar romantis siap diputar"}
            </span>
          </p>
        )}

        {/* Primary CTA */}
        <div className="mt-5 flex flex-col items-center gap-2">
          <motion.button
            type="button"
            whileHover={isReduced ? undefined : { y: -2 }}
            whileTap={isReduced ? undefined : { scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
            onClick={() => triggerOpen(musicEnabled, false)}
            className="ea-btn-editorial inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: primary,
              color: buttonText,
            }}
          >
            <MailOpen className="h-4 w-4" />
            Buka Undangan
          </motion.button>

          <button
            type="button"
            onClick={() => triggerOpen(false, true)}
            className="mt-1 min-h-[36px] text-[11px] underline-offset-4 hover:underline opacity-70 hover:opacity-100 cursor-pointer"
          >
            Lewati Animasi
          </button>
        </div>
      </div>
    </div>
  );
}
