"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, Minus, Plus } from "lucide-react";
import { resolveEffectiveMotionProfile } from "@/lib/invitations/motion-engine";
import { getQuranVerseById, getQuranVerseByUrl } from "@/lib/invitations/music-library";
import {
  buildGoogleCalendarUrl,
  buildMapsUrl,
  downloadCalendarIcs,
  formatDateLongId,
} from "@/lib/invitations/event-calendar";
import type {
  InvitationRenderData,
  PersonalizedGuestInfo,
  StudioCustomization,
  StudioSectionKey,
  TemplateDefinition,
} from "@/lib/invitations/types";
import {
  DEFAULT_SECTION_ORDER,
  hexToRgb,
  hexWithAlpha,
  isColorDark,
  isSafeExternalHttpUrl,
  resolveFontFamilyCss,
} from "@/lib/invitations/types";
import { InvitationMusicPlayer } from "../invitation-music-player";
import { SmoothScroll, useSmoothScrollLock } from "@/components/motion/smooth-scroll";
import { CursorGlow } from "@/components/motion/cursor-glow";
import { copyText, useCountdown, useRsvp, type RsvpStatus, type Wish } from "../shared/use-invitation-core";
import { FolioCover } from "./folio-cover";
import { FolioLightbox } from "./folio-lightbox";
import {
  FOLIO_EASE,
  FolioContext,
  FolioImage,
  Label,
  Parallax,
  Reveal,
  SectionHead,
  useFolio,
  type FolioTokens,
} from "./folio-primitives";

export interface EditorialFolioProps {
  template: TemplateDefinition;
  data: InvitationRenderData;
  studioConfig: StudioCustomization;
  mode: "live" | "demo" | "studio-preview";
  personalizedGuest?: PersonalizedGuestInfo | null;
  onlyRsvp?: boolean;
  contained?: boolean;
  viewportHint?: "mobile" | "tablet" | "desktop";
  openingResetKey?: number;
  motionReplayKey?: number;
}


// ---------------------------------------------------------------------------
// Colour helpers
// ---------------------------------------------------------------------------

function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  const h = (n: number) => n.toString(16).padStart(2, "0");
  return `#${h(m(ca.r, cb.r))}${h(m(ca.g, cb.g))}${h(m(ca.b, cb.b))}`;
}

function buildTokens(
  template: TemplateDefinition,
  data: InvitationRenderData,
  studioConfig: StudioCustomization
): FolioTokens & { waxColor: string } {
  const paper = data.settings.backgroundColor || template.palette.background;
  const dark = isColorDark(paper);
  const ink = studioConfig.textColor || (dark ? "#F1ECE2" : "#1C1B1A");
  const rawAccent = studioConfig.buttonColor || data.settings.primaryColor || template.palette.primary;
  // Mute whatever accent the couple picked toward warm taupe so it reads organic, never neon.
  const accent = mixHex(rawAccent, dark ? "#B9AE9C" : "#8A8174", 0.22);
  return {
    paper,
    paperDeep: mixHex(paper, ink, dark ? 0.08 : 0.045),
    ink,
    muted: dark ? hexWithAlpha(ink, 0.66) : mixHex("#6E685F", ink, 0.1),
    accent,
    hairline: hexWithAlpha(ink, 0.14),
    hairlineStrong: hexWithAlpha(ink, 0.32),
    headingFont: resolveFontFamilyCss(data.settings.fontHeading || template.typography.headingFont, "heading"),
    bodyFont: resolveFontFamilyCss(data.settings.fontBody || template.typography.bodyFont, "body"),
    isDark: dark,
    waxColor: mixHex(rawAccent, "#2A1A12", 0.38),
  };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

function firstToken(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

function formatDateShortDots(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${pad2(d.getDate())} · ${pad2(d.getMonth() + 1)} · ${d.getFullYear()}`;
}

function formatWishDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function EditorialFolio({
  template,
  data,
  studioConfig,
  mode,
  personalizedGuest,
  onlyRsvp = false,
  contained = false,
  viewportHint = "desktop",
  openingResetKey = 0,
  motionReplayKey = 0,
}: EditorialFolioProps) {
  const osReduced = useReducedMotion();
  const motionProfile = useMemo(
    () => resolveEffectiveMotionProfile(template, studioConfig, Boolean(osReduced)),
    [template, studioConfig, osReduced]
  );
  const reduced = motionProfile.reduced;
  const parallax = studioConfig.enableParallax !== false;
  const tokens = useMemo(() => buildTokens(template, data, studioConfig), [template, data, studioConfig]);

  const [opened, setOpened] = useState(onlyRsvp);
  const [musicStarted, setMusicStarted] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  useSmoothScrollLock(!opened);
  useSmoothScrollLock(lightboxIdx !== null);
  const [frameH, setFrameH] = useState<number | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2600);
  };

  useEffect(() => {
    if (openingResetKey > 0) {
      setOpened(onlyRsvp);
      setMusicStarted(false);
      scrollerRef.current?.scrollTo({ top: 0 });
    }
  }, [openingResetKey, onlyRsvp]);

  // In the studio preview the invitation scrolls inside a frame, so "one screen" = frame height.
  useEffect(() => {
    if (!contained || !frameRef.current) return;
    const el = frameRef.current;
    const ro = new ResizeObserver(() => setFrameH(el.clientHeight));
    ro.observe(el);
    setFrameH(el.clientHeight);
    return () => ro.disconnect();
  }, [contained]);

  const screenH = contained ? (frameH ? `${frameH}px` : "100%") : "100svh";
  // Split-screen only when there is real room: real desktop pages, or the studio's desktop frame.
  const allowSplit = !contained || viewportHint === "desktop";

  const rsvp = useRsvp(data, mode, personalizedGuest, notify);
  const targetDateIso = data.akadDate || data.receptionDate;
  const countdown = useCountdown(targetDateIso);

  const effectiveMusicEnabled = data.settings.enableMusic && studioConfig.musicMode !== "none";
  const activeQuranVerse = useMemo(() => {
    if (studioConfig.musicMode !== "quran") return undefined;
    return getQuranVerseById(studioConfig.quranVerseId) ?? getQuranVerseByUrl(data.musicUrl);
  }, [studioConfig.musicMode, studioConfig.quranVerseId, data.musicUrl]);

  const coverUrl = data.coverImageUrl || template.heroPhotoUrl || data.media[0]?.url || null;
  const initials: [string, string] = [
    data.partner1FullName.charAt(0).toUpperCase(),
    data.partner2FullName.charAt(0).toUpperCase(),
  ];
  const coupleTitle = `${data.partner1FullName} & ${data.partner2FullName}`;
  const dateLong = formatDateLongId(targetDateIso);
  const dateDots = formatDateShortDots(targetDateIso);

  const storyItems = useMemo(
    () =>
      (data.loveStory || "")
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((story, idx) => {
          const match = story.match(/^([^(—–-]+?)\s*(?:\(([^)]+)\))?\s*[—–-]\s*(.+)$/s);
          return {
            title: match?.[1]?.trim() || `Babak ${idx + 1}`,
            year: match?.[2]?.trim() || pad2(idx + 1),
            body: match?.[3]?.trim() || story,
          };
        }),
    [data.loveStory]
  );

  const orderedSections: StudioSectionKey[] =
    studioConfig.sectionOrder.length > 0 ? studioConfig.sectionOrder : DEFAULT_SECTION_ORDER;

  // Reading-progress hairline
  const { scrollYProgress } = useScroll({ container: contained ? scrollerRef : undefined });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });

  let folioNo = 0;
  const nextNo = () => pad2(++folioNo);

  const ctx = useMemo(
    () => ({ scrollerRef: contained ? scrollerRef : undefined, reduced, parallax, tokens }),
    [contained, reduced, parallax, tokens]
  );

  const splitCls = allowSplit ? "@5xl:grid @5xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : "";
  const showOnSplit = allowSplit ? "hidden @5xl:block" : "hidden";
  const hideOnSplit = allowSplit ? "@5xl:hidden" : "";

  const renderSection = (key: StudioSectionKey) => {
    if (onlyRsvp && key !== "rsvp" && key !== "guestbook") return null;
    switch (key) {
      case "hero":
        return (
          <MobileHero
            key="hero"
            className={hideOnSplit}
            screenH={screenH}
            coverUrl={coverUrl}
            headline={data.headline || "The Wedding Of"}
            partner1={data.partner1FullName}
            partner2={data.partner2FullName}
            dateDots={dateDots}
            dateLong={dateLong}
          />
        );
      case "greeting":
        return (
          <section key="greeting" className="px-6 py-20 @3xl:px-14 @3xl:py-28">
            <SectionHead index={nextNo()} kicker="Prakata" title={studioConfig.greetingTitle} />
            <Reveal delay={0.1} className="mt-10 grid gap-8 @3xl:grid-cols-[1fr_2fr]">
              <Label className="pt-2">
                {personalizedGuest?.name ? `Untuk ${personalizedGuest.name}` : "Dengan Hormat"}
              </Label>
              <p
                className="ea-dropcap text-[15px] leading-[1.85] @3xl:text-base"
                style={{ ["--ea-heading-font" as string]: tokens.headingFont, color: tokens.ink }}
              >
                {studioConfig.greetingBody}
              </p>
            </Reveal>
            {activeQuranVerse && (
              <Reveal delay={0.15} className="mt-16 border-y py-10 text-center" style={{ borderColor: tokens.hairline }}>
                <Label>
                  {activeQuranVerse.surahName} · {activeQuranVerse.qariName}
                </Label>
                <p dir="rtl" lang="ar" className="mt-6 text-2xl leading-[2.1] @3xl:text-3xl">
                  {activeQuranVerse.arabicText}
                </p>
                <p
                  className="mx-auto mt-6 max-w-md text-lg italic font-light leading-relaxed"
                  style={{ fontFamily: tokens.headingFont, color: tokens.muted }}
                >
                  &ldquo;{activeQuranVerse.indonesianTranslation}&rdquo;
                </p>
              </Reveal>
            )}
          </section>
        );
      case "couple":
        return <CoupleSection key="couple" index={nextNo()} data={data} />;
      case "loveStory":
        if (!data.settings.showLoveStory || storyItems.length === 0) return null;
        return <StorySection key="loveStory" index={nextNo()} items={storyItems} media={data.media} />;
      case "countdown":
        if (!data.settings.showCountdown || !targetDateIso) return null;
        return (
          <CountdownBand
            key="countdown"
            countdown={countdown}
            dateLong={dateLong}
            calendarUrl={buildGoogleCalendarUrl({
              title: `Pernikahan ${coupleTitle}`,
              dateIso: data.akadDate || data.receptionDate,
              timeText: data.akadDate ? data.akadTime : data.receptionTime,
              venue: data.akadDate ? data.akadVenue : data.receptionVenue,
              address: data.akadDate ? data.akadAddress : data.receptionAddress,
            })}
            onIcs={() => downloadCalendarIcs(data)}
          />
        );
      case "events":
        return <EventsSection key="events" index={nextNo()} data={data} coupleTitle={coupleTitle} />;
      case "gallery":
        if (!data.settings.showGallery || data.media.length === 0) return null;
        return (
          <GallerySection key="gallery" index={nextNo()} media={data.media} onOpen={(i) => setLightboxIdx(i)} />
        );
      case "rsvp":
        if (!data.settings.showRsvp) return null;
        return (
          <RsvpSection
            key="rsvp"
            index={nextNo()}
            rsvp={rsvp}
            mode={mode}
            personalized={Boolean(personalizedGuest?.name)}
          />
        );
      case "guestbook":
        if (!data.settings.showGuestbook) return null;
        return <GuestbookSection key="guestbook" index={nextNo()} wishes={rsvp.wishes} />;
      case "gift":
        if (!data.settings.showDigitalGift || !(data.bankAccountNo || data.qrisImageUrl)) return null;
        return <GiftSection key="gift" index={nextNo()} data={data} notify={notify} />;
      case "liveStream":
        if (!studioConfig.liveStreamUrl || !isSafeExternalHttpUrl(studioConfig.liveStreamUrl)) return null;
        return (
          <section key="liveStream" className="px-6 py-14 @3xl:px-14">
            <Reveal>
              <a
                href={studioConfig.liveStreamUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-6 border-y py-8"
                style={{ borderColor: tokens.hairlineStrong }}
              >
                <span>
                  <Label>Siaran Langsung{studioConfig.liveStreamTime ? ` · ${studioConfig.liveStreamTime}` : ""}</Label>
                  <span className="mt-2 block text-3xl font-light" style={{ fontFamily: tokens.headingFont }}>
                    {studioConfig.liveStreamTitle || "Siaran Langsung Pernikahan"}
                  </span>
                </span>
                <ArrowUpRight
                  className="h-6 w-6 shrink-0 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1"
                  strokeWidth={1}
                />
              </a>
            </Reveal>
          </section>
        );
      case "closing":
        return (
          <ClosingSection
            key="closing"
            data={data}
            coupleTitle={coupleTitle}
            personalizedGuest={personalizedGuest}
            templateName={template.name}
          />
        );
      default:
        return null;
    }
  };

  return (
    <FolioContext.Provider value={ctx}>
      <div
        ref={frameRef}
        className={`relative w-full @container ${contained ? "h-full overflow-hidden rounded-2xl" : "min-h-screen"}`}
        style={{ backgroundColor: tokens.paper, color: tokens.ink, fontFamily: tokens.bodyFont }}
      >
        <SmoothScroll enabled={!contained && !onlyRsvp && studioConfig.smoothScroll !== false} />
        {opened && !contained && studioConfig.cursorGlow !== false && (
          <CursorGlow color={tokens.accent} dark={tokens.isDark} strength={0.14} className="z-[55]" />
        )}
        <div
          ref={scrollerRef}
          className={contained ? "h-full overflow-y-auto overflow-x-hidden overscroll-contain" : "overflow-x-clip"}
        >
          {onlyRsvp ? (
            <header className="px-6 pt-14 pb-4 text-center">
              <Label>{data.headline || "The Wedding Of"}</Label>
              <h1 className="mt-3 text-4xl font-light" style={{ fontFamily: tokens.headingFont }}>
                {coupleTitle}
              </h1>
            </header>
          ) : null}

          <div className={splitCls}>
            {/* Desktop: sticky cover spread on the left */}
            {!onlyRsvp && (
              <aside className={`${showOnSplit} relative`}>
                <div className="sticky top-0 overflow-hidden" style={{ height: screenH }}>
                  <StickySpread
                    coverUrl={coverUrl}
                    headline={data.headline || "The Wedding Of"}
                    partner1={data.partner1FullName}
                    partner2={data.partner2FullName}
                    dateLong={dateLong}
                    dateDots={dateDots}
                    progress={progress}
                  />
                </div>
              </aside>
            )}

            <main key={`${template.code}-${motionReplayKey}`} className="relative min-w-0">
              {mode === "demo" && !onlyRsvp && (
                <div className="flex items-center justify-between border-b px-6 py-3 @3xl:px-14" style={{ borderColor: tokens.hairline }}>
                  <Label>Live Demo · {template.name}</Label>
                  <Label>Mode Baca Saja</Label>
                </div>
              )}
              {orderedSections.map(renderSection)}
            </main>
          </div>
        </div>

        {/* Paper grain */}
        <div
          className={`ea-grain-overlay ${tokens.isDark ? "ea-grain-overlay--dark" : ""} ${contained ? "absolute" : "fixed"} inset-0 z-[60]`}
          aria-hidden="true"
        />

        {/* Reading progress (mobile / non-split) */}
        {opened && !onlyRsvp && (
          <motion.div
            className={`${contained ? "absolute" : "fixed"} left-0 right-0 top-0 z-[61] h-px origin-left ${allowSplit ? "@5xl:hidden" : ""}`}
            style={{ scaleX: progress, backgroundColor: tokens.accent }}
            aria-hidden="true"
          />
        )}

        <InvitationMusicPlayer
          enabled={effectiveMusicEnabled}
          musicUrl={data.musicUrl}
          musicTitle={data.musicTitle}
          musicMode={studioConfig.musicMode}
          musicLoop={studioConfig.musicLoop}
          musicStartSeconds={studioConfig.musicStartSeconds}
          musicAutoplayAfterOpen={studioConfig.musicAutoplayAfterOpen}
          quranVerseTitle={activeQuranVerse?.surahName}
          qariName={activeQuranVerse?.qariName}
          started={musicStarted}
          volume={studioConfig.musicVolume}
          accentColor={tokens.accent}
          surfaceColor={tokens.paper}
          textColor={tokens.ink}
          contained={contained}
          positionClassName={
            contained
              ? "absolute bottom-4 right-4 z-[65]"
              : "fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-[65] lg:bottom-8 lg:right-8"
          }
        />

        <AnimatePresence>
          {!opened && (
            <FolioCover
              key="folio-cover"
              tokens={tokens}
              waxColor={tokens.waxColor}
              headline={data.headline || "The Wedding Of"}
              partner1={firstToken(data.partner1FullName)}
              partner2={firstToken(data.partner2FullName)}
              initials={initials}
              dateShort={dateDots}
              coverUrl={coverUrl}
              guestPrefix={studioConfig.guestGreetingPrefix}
              guestName={personalizedGuest?.name}
              contained={contained}
              reduced={motionProfile.reduced}
              onOpen={() => {
                setOpened(true);
                if (effectiveMusicEnabled && studioConfig.musicAutoplayAfterOpen !== false) {
                  setMusicStarted(true);
                }
              }}
            />
          )}
        </AnimatePresence>

        <FolioLightbox
          items={data.media}
          index={lightboxIdx}
          onChange={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
          contained={contained}
          headingFont={tokens.headingFont}
          reduced={motionProfile.reduced}
        />

        {/* Micro-toast */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              role="status"
              className={`${contained ? "absolute" : "fixed"} inset-x-0 bottom-24 z-[90] flex justify-center px-6 pointer-events-none`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.5, ease: FOLIO_EASE }}
            >
              <span
                className="flex max-w-sm items-center gap-2.5 px-4 py-2.5 text-[12px] tracking-[0.02em]"
                style={{ backgroundColor: tokens.isDark ? tokens.paperDeep : "#1C1B1A", color: "#F6F1E7" }}
              >
                <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                {toastMsg}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </FolioContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function StickySpread({
  coverUrl,
  headline,
  partner1,
  partner2,
  dateLong,
  dateDots,
  progress,
}: {
  coverUrl: string | null;
  headline: string;
  partner1: string;
  partner2: string;
  dateLong: string;
  dateDots: string;
  progress: ReturnType<typeof useSpring>;
}) {
  const { tokens, reduced } = useFolio();
  return (
    <div className="relative h-full w-full text-[#F6F1E7]">
      {coverUrl && (
        <motion.img
          src={coverUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
          initial={reduced ? false : { scale: 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 3.2, ease: FOLIO_EASE }}
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background: coverUrl
            ? "linear-gradient(180deg, rgba(20,19,18,0.45) 0%, rgba(20,19,18,0.05) 35%, rgba(20,19,18,0.75) 100%)"
            : tokens.ink,
        }}
      />
      <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
        <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.3em] opacity-85">
          <span>Edisi Pernikahan</span>
          <span className="tabular-nums">{dateDots}</span>
        </div>
        <div>
          <p className="flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.32em] opacity-80">
            <span className="h-px w-8 bg-current" />
            {headline}
          </p>
          <h1
            className="mt-5 font-light leading-[0.9] tracking-[-0.02em] text-[clamp(3rem,5.4vw,6rem)]"
            style={{ fontFamily: tokens.headingFont }}
          >
            {partner1}
            <span className="block pl-[12%]">
              <em className="font-light" style={{ color: tokens.accent }}>
                &amp;
              </em>{" "}
              {partner2}
            </span>
          </h1>
          <div className="mt-8 flex items-center justify-between gap-6 border-t border-white/25 pt-4">
            <span className="text-sm italic font-light" style={{ fontFamily: tokens.headingFont }}>
              {dateLong}
            </span>
            <div className="h-px w-24 overflow-hidden bg-white/20">
              <motion.div className="h-full origin-left bg-white/80" style={{ scaleX: progress }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileHero({
  className,
  screenH,
  coverUrl,
  headline,
  partner1,
  partner2,
  dateDots,
  dateLong,
}: {
  className?: string;
  screenH: string;
  coverUrl: string | null;
  headline: string;
  partner1: string;
  partner2: string;
  dateDots: string;
  dateLong: string;
}) {
  const { tokens, reduced } = useFolio();
  return (
    <section className={`relative overflow-hidden ${className ?? ""}`} style={{ minHeight: screenH }}>
      <div className="relative flex flex-col" style={{ minHeight: screenH }}>
        {/* Masthead */}
        <div className="flex items-center justify-between px-6 pt-6 text-[10px] font-medium uppercase tracking-[0.3em]" style={{ color: tokens.muted }}>
          <span>{headline}</span>
          <span className="tabular-nums">{dateDots}</span>
        </div>
        <div className="mx-6 mt-4 h-px" style={{ backgroundColor: tokens.hairline }} />

        {/* Names overlap the photograph: text layer moves slower than the image */}
        <div className="relative mt-8 flex-1 px-6">
          <Parallax distance={40} className="relative z-10">
            <h1
              className="font-light leading-[0.86] tracking-[-0.02em] text-[clamp(3.2rem,17cqw,6rem)]"
              style={{ fontFamily: tokens.headingFont }}
            >
              <span className="block">{firstToken(partner1)}</span>
              <span className="block pl-[22%]">
                <em className="font-light" style={{ color: tokens.accent }}>
                  &amp;
                </em>
              </span>
              <span className="block text-right">{firstToken(partner2)}</span>
            </h1>
          </Parallax>

          {coverUrl && (
            <div className="relative mt-8 ml-[18%] mr-[-1.5rem]">
              <FolioImage src={coverUrl} alt={`${partner1} & ${partner2}`} priority drift={70} className="aspect-[4/5] w-full" />
              <span
                className="ea-vertical-text absolute -left-6 top-0 text-[10px] font-medium uppercase tracking-[0.3em]"
                style={{ color: tokens.muted }}
              >
                {dateLong}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 px-6 pb-8 pt-10">
          <span className="relative h-10 w-px overflow-hidden" style={{ backgroundColor: tokens.hairline }}>
            <motion.span
              className="absolute inset-x-0 top-0 h-1/2"
              style={{ backgroundColor: tokens.ink }}
              animate={reduced ? undefined : { y: ["-100%", "200%"] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: FOLIO_EASE }}
            />
          </span>
          <Label>Gulir untuk membaca</Label>
        </div>
      </div>
    </section>
  );
}

function CoupleSection({ index, data }: { index: string; data: InvitationRenderData }) {
  const { tokens } = useFolio();
  const partners = [
    { name: data.partner1FullName, parents: data.partner1Parents, photo: data.partner1PhotoUrl, role: "Mempelai I" },
    { name: data.partner2FullName, parents: data.partner2Parents, photo: data.partner2PhotoUrl, role: "Mempelai II" },
  ];
  return (
    <section className="px-6 py-20 @3xl:px-14 @3xl:py-28">
      <SectionHead index={index} kicker="Mempelai" title="Dua jiwa," italic="satu cerita" />
      <div className="mt-14 grid grid-cols-12 gap-x-4">
        {partners.map((p, i) => {
          const left = i === 0;
          return (
            <article
              key={p.role}
              className={
                left
                  ? "col-span-9 col-start-1 @3xl:col-span-6"
                  : "col-span-9 col-start-4 -mt-6 @3xl:col-span-5 @3xl:col-start-8 @3xl:mt-40"
              }
            >
              {p.photo ? (
                <FolioImage
                  src={p.photo}
                  alt={p.name}
                  direction={left ? "left" : "right"}
                  className="aspect-[3/4] w-full"
                  drift={left ? 50 : 80}
                />
              ) : (
                <div
                  className="flex aspect-[3/4] w-full items-center justify-center text-7xl italic font-light"
                  style={{ backgroundColor: tokens.paperDeep, fontFamily: tokens.headingFont, color: tokens.accent }}
                >
                  {p.name.charAt(0)}
                </div>
              )}
              <Reveal delay={0.15} className={`mt-5 ${left ? "" : "text-right"}`}>
                <Label>{p.role}</Label>
                <h3 className="mt-2 text-[2rem] leading-[1.05] font-light" style={{ fontFamily: tokens.headingFont }}>
                  {p.name}
                </h3>
                {p.parents && (
                  <p className="mt-3 text-[13px] leading-relaxed" style={{ color: tokens.muted }}>
                    {p.parents}
                  </p>
                )}
              </Reveal>
              {left && (
                <Parallax distance={-90} className="pointer-events-none relative z-10 -mb-10 mt-4 text-right @3xl:hidden">
                  <span className="text-[6rem] leading-none italic font-light" style={{ fontFamily: tokens.headingFont, color: tokens.accent }}>
                    &amp;
                  </span>
                </Parallax>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function StorySection({
  index,
  items,
  media,
}: {
  index: string;
  items: Array<{ title: string; year: string; body: string }>;
  media: InvitationRenderData["media"];
}) {
  const { tokens } = useFolio();
  return (
    <section className="py-20 @3xl:py-28">
      <div className="px-6 @3xl:px-14">
        <SectionHead index={index} kicker="Kisah Cinta" title="Bab demi bab," italic="menuju hari ini" />
      </div>
      <ol className="mt-16 space-y-20 @3xl:space-y-28">
        {items.map((item, i) => {
          const photo = media.length > 0 ? media[(i + 1) % media.length]?.url : undefined;
          const flip = i % 2 === 1;
          return (
            <li key={`${item.title}-${i}`} className="grid grid-cols-12 items-end gap-x-4">
              {photo && (
                <div
                  className={
                    flip
                      ? "col-span-8 col-start-5 row-start-1 @3xl:col-span-6 @3xl:col-start-7"
                      : "col-span-8 col-start-1 row-start-1 @3xl:col-span-6"
                  }
                >
                  <FolioImage
                    src={photo}
                    alt={item.title}
                    direction={flip ? "right" : "left"}
                    className={i % 3 === 0 ? "aspect-[4/5] w-full" : "aspect-[5/4] w-full"}
                  />
                </div>
              )}
              <div
                className={`${
                  flip
                    ? "col-span-10 col-start-2 @3xl:col-span-5 @3xl:col-start-1 @3xl:row-start-1 @3xl:pl-14"
                    : "col-span-10 col-start-3 @3xl:col-span-5 @3xl:col-start-8 @3xl:row-start-1 @3xl:pr-14"
                } relative ${photo ? "-mt-10 @3xl:mt-0" : ""} px-6 @3xl:px-0`}
              >
                <Reveal>
                  <div className="p-5 @3xl:p-0" style={{ backgroundColor: photo ? tokens.paper : undefined }}>
                    <span
                      className="block text-[3.5rem] leading-none font-light tabular-nums @3xl:text-[5rem]"
                      style={{ fontFamily: tokens.headingFont, color: tokens.accent }}
                    >
                      {item.year}
                    </span>
                    <h3 className="mt-3 text-2xl font-light italic" style={{ fontFamily: tokens.headingFont }}>
                      {item.title}
                    </h3>
                    <p className="mt-3 text-[14px] leading-[1.8]" style={{ color: tokens.muted }}>
                      {item.body}
                    </p>
                  </div>
                </Reveal>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function CountdownBand({
  countdown,
  dateLong,
  calendarUrl,
  onIcs,
}: {
  countdown: { days: number; hours: number; mins: number; secs: number; done: boolean };
  dateLong: string;
  calendarUrl: string | null;
  onIcs: () => void;
}) {
  const { tokens } = useFolio();
  const ivory = "#F6F1E7";
  const bandBg = tokens.isDark ? tokens.paperDeep : "#1C1B1A";
  const units = [
    { label: "Hari", value: countdown.days },
    { label: "Jam", value: countdown.hours },
    { label: "Menit", value: countdown.mins },
    { label: "Detik", value: countdown.secs },
  ];
  return (
    <section className="relative overflow-hidden px-6 py-20 @3xl:px-14 @3xl:py-24" style={{ backgroundColor: bandBg, color: ivory }}>
      <div className="ea-grain-overlay ea-grain-overlay--dark absolute inset-0" aria-hidden="true" />
      <Reveal className="relative">
        <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.3em] text-white/60">
          <span>Menuju Hari Bahagia</span>
          <span>{countdown.done ? "Hari ini" : "Hitung Mundur"}</span>
        </div>
        <div className="mt-10 grid grid-cols-4 border-y border-white/15">
          {units.map((u, i) => (
            <div key={u.label} className={`py-6 ${i > 0 ? "border-l border-white/15 pl-3 @3xl:pl-6" : ""}`}>
              <span
                className="block text-[2.6rem] leading-none font-light tabular-nums @3xl:text-[4.5rem]"
                style={{ fontFamily: tokens.headingFont }}
              >
                {pad2(u.value)}
              </span>
              <span className="mt-3 block text-[10px] uppercase tracking-[0.24em] text-white/55">{u.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-5">
          <p className="text-xl italic font-light" style={{ fontFamily: tokens.headingFont }}>
            {dateLong}
          </p>
          <div className="flex items-center gap-5">
            {calendarUrl && (
              <a
                href={calendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-2 border-b border-white/40 text-[11px] uppercase tracking-[0.22em] hover:border-white"
              >
                Tambah ke Kalender
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" strokeWidth={1.25} />
              </a>
            )}
            <button
              type="button"
              onClick={onIcs}
              className="min-h-[44px] text-[11px] uppercase tracking-[0.22em] text-white/60 hover:text-white cursor-pointer"
            >
              .ics
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function EventsSection({
  index,
  data,
  coupleTitle,
}: {
  index: string;
  data: InvitationRenderData;
  coupleTitle: string;
}) {
  const { tokens } = useFolio();
  const events = [
    {
      key: "akad",
      title: data.akadTitle || "Akad Nikah",
      dateIso: data.akadDate,
      time: data.akadTime,
      venue: data.akadVenue,
      address: data.akadAddress,
    },
    {
      key: "resepsi",
      title: data.receptionTitle || "Resepsi Pernikahan",
      dateIso: data.receptionDate,
      time: data.receptionTime,
      venue: data.receptionVenue,
      address: data.receptionAddress,
    },
  ].filter((e) => e.dateIso || e.venue);

  return (
    <section className="px-6 py-20 @3xl:px-14 @3xl:py-28">
      <SectionHead index={index} kicker="Rangkaian Acara" title="Waktu &" italic="tempat" />
      <div className="mt-14 space-y-8 @3xl:grid @3xl:grid-cols-2 @3xl:gap-6 @3xl:space-y-0">
        {events.map((ev, i) => {
          const calUrl = buildGoogleCalendarUrl({
            title: `${ev.title} — ${coupleTitle}`,
            dateIso: ev.dateIso,
            timeText: ev.time,
            venue: ev.venue,
            address: ev.address,
          });
          const mapsUrl = buildMapsUrl(data.googleMapsUrl, ev.venue, ev.address);
          const rows = [
            { label: "Tanggal", value: formatDateLongId(ev.dateIso) },
            { label: "Waktu", value: ev.time },
            { label: "Tempat", value: ev.venue },
            { label: "Alamat", value: ev.address },
          ].filter((r) => r.value);
          return (
            <Reveal key={ev.key} delay={i * 0.12} as="article" className={i === 1 ? "@3xl:mt-16" : ""}>
              <div className="relative border" style={{ borderColor: tokens.hairlineStrong }}>
                {/* Ticket head */}
                <div className="flex items-start justify-between gap-4 px-5 pt-5">
                  <span className="text-[11px] tabular-nums tracking-[0.2em]" style={{ color: tokens.muted }}>
                    Acara {pad2(i + 1)}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.24em]" style={{ color: tokens.muted }}>
                    Admit One
                  </span>
                </div>
                <h3 className="px-5 pt-4 pb-6 text-[2.2rem] leading-[1] font-light" style={{ fontFamily: tokens.headingFont }}>
                  {ev.title}
                </h3>
                <dl>
                  {rows.map((r) => (
                    <div
                      key={r.label}
                      className="grid grid-cols-[5.5rem_1fr] gap-3 border-t px-5 py-3.5"
                      style={{ borderColor: tokens.hairline }}
                    >
                      <dt className="pt-0.5 text-[10px] font-medium uppercase tracking-[0.22em]" style={{ color: tokens.muted }}>
                        {r.label}
                      </dt>
                      <dd className="text-[14px] leading-snug tabular-nums">{r.value}</dd>
                    </div>
                  ))}
                </dl>
                {/* Perforation */}
                <div className="relative h-0">
                  <span
                    className="absolute -left-[9px] -top-[9px] h-[18px] w-[18px] rounded-full border"
                    style={{ backgroundColor: tokens.paper, borderColor: tokens.hairlineStrong, clipPath: "inset(0 0 0 50%)" }}
                  />
                  <span
                    className="absolute -right-[9px] -top-[9px] h-[18px] w-[18px] rounded-full border"
                    style={{ backgroundColor: tokens.paper, borderColor: tokens.hairlineStrong, clipPath: "inset(0 50% 0 0)" }}
                  />
                  <span className="absolute inset-x-4 top-0 border-t border-dashed" style={{ borderColor: tokens.hairlineStrong }} />
                </div>
                {/* Stub actions */}
                <div className="grid grid-cols-2">
                  {calUrl ? (
                    <a
                      href={calUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-[52px] items-center justify-between gap-2 px-5 text-[11px] uppercase tracking-[0.18em] transition-colors"
                    >
                      Kalender
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" strokeWidth={1.25} />
                    </a>
                  ) : (
                    <span />
                  )}
                  {mapsUrl ? (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-[52px] items-center justify-between gap-2 border-l px-5 text-[11px] uppercase tracking-[0.18em]"
                      style={{ borderColor: tokens.hairline }}
                    >
                      Petunjuk Arah
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" strokeWidth={1.25} />
                    </a>
                  ) : (
                    <span />
                  )}
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function GallerySection({
  index,
  media,
  onOpen,
}: {
  index: string;
  media: InvitationRenderData["media"];
  onOpen: (i: number) => void;
}) {
  const { tokens } = useFolio();
  const columns: Array<Array<{ item: InvitationRenderData["media"][number]; i: number }>> = [[], []];
  media.forEach((item, i) => columns[i % 2]!.push({ item, i }));
  const aspects = ["aspect-[3/4]", "aspect-[4/5]", "aspect-square", "aspect-[2/3]"];

  return (
    <section className="py-20 @3xl:py-28">
      <div className="px-6 @3xl:px-14">
        <SectionHead index={index} kicker="Galeri" title="Potret" italic="yang kami simpan" />
      </div>
      <div className="mt-14 grid grid-cols-2 gap-3 px-3 @3xl:gap-6 @3xl:px-14">
        {columns.map((col, ci) => (
          <Parallax key={ci} distance={ci === 1 ? -80 : 0} className={ci === 1 ? "pt-16" : ""}>
            <div className="space-y-3 @3xl:space-y-6">
              {col.map(({ item, i }) => (
                <figure key={item.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(i)}
                    aria-label={`Buka foto ${i + 1}${item.caption ? `: ${item.caption}` : ""}`}
                    className="group block w-full cursor-zoom-in"
                  >
                    <FolioImage
                      src={item.url}
                      alt={item.caption || `Foto ${i + 1}`}
                      delay={(i % 2) * 0.1}
                      className={`${aspects[i % aspects.length]} w-full`}
                      sizes="(min-width: 1024px) 30vw, 50vw"
                    />
                  </button>
                  <figcaption className="mt-2 flex gap-2 text-[11px] leading-snug" style={{ color: tokens.muted }}>
                    <span className="tabular-nums">{pad2(i + 1)}</span>
                    {item.caption && <span className="italic">{item.caption}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </Parallax>
        ))}
      </div>
    </section>
  );
}

function RsvpSection({
  index,
  rsvp,
  mode,
  personalized,
}: {
  index: string;
  rsvp: ReturnType<typeof useRsvp>;
  mode: EditorialFolioProps["mode"];
  personalized: boolean;
}) {
  const { tokens, reduced } = useFolio();
  const statuses: Array<{ value: RsvpStatus; label: string }> = [
    { value: "ATTENDING", label: "Hadir" },
    { value: "MAYBE", label: "Ragu" },
    { value: "NOT_ATTENDING", label: "Berhalangan" },
  ];
  const fieldCls = "w-full bg-transparent border-0 border-b px-0 py-3 text-[15px] outline-none transition-colors focus:border-current placeholder:opacity-40";
  const fieldStyle = { borderColor: tokens.hairlineStrong, color: tokens.ink };

  return (
    <section className="px-6 py-20 @3xl:px-14 @3xl:py-28">
      <SectionHead index={index} kicker="RSVP" title="Mohon" italic="konfirmasi" />
      <div className="mt-12 grid gap-10 @3xl:grid-cols-[1fr_1.6fr]">
        <Reveal>
          <p className="text-[15px] leading-[1.8]" style={{ color: tokens.muted }}>
            Mohon konfirmasikan kehadiran serta tuliskan doa restu Anda.
          </p>
          {mode !== "live" && (
            <p className="mt-4 text-[11px] uppercase tracking-[0.18em]" style={{ color: tokens.accent }}>
              Mode Simulasi {mode === "demo" ? "Demo Read-Only" : "Creative Studio"} — data tidak tersimpan ke database.
            </p>
          )}
        </Reveal>

        <AnimatePresence mode="wait" initial={false}>
          {rsvp.submitted ? (
            <motion.div
              key="done"
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: FOLIO_EASE }}
              className="border-y py-10"
              style={{ borderColor: tokens.hairlineStrong }}
            >
              <Label>Konfirmasi Terkirim</Label>
              <p className="mt-4 text-3xl italic font-light leading-tight" style={{ fontFamily: tokens.headingFont }}>
                Terima kasih atas doa restu Anda.
              </p>
              <button
                type="button"
                onClick={() => rsvp.setSubmitted(false)}
                className="mt-6 min-h-[44px] border-b text-[11px] uppercase tracking-[0.2em] cursor-pointer"
                style={{ borderColor: tokens.ink }}
              >
                Kirim Ucapan Lainnya
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              onSubmit={rsvp.submit}
              className="space-y-7"
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: FOLIO_EASE }}
            >
              <label className="block">
                <Label>Nama Tamu</Label>
                <input
                  required
                  value={rsvp.guestName}
                  onChange={(e) => rsvp.setGuestName(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  readOnly={false}
                  className={`${fieldCls} text-xl font-light`}
                  style={{ ...fieldStyle, fontFamily: tokens.headingFont }}
                  autoComplete="name"
                />
                {personalized && (
                  <span className="mt-1.5 block text-[11px]" style={{ color: tokens.muted }}>
                    Undangan personal — nama sudah terisi.
                  </span>
                )}
              </label>

              <fieldset>
                <legend>
                  <Label>Status Kehadiran</Label>
                </legend>
                <div className="mt-3 grid grid-cols-3 border" style={{ borderColor: tokens.hairlineStrong }}>
                  {statuses.map((s, i) => {
                    const active = rsvp.status === s.value;
                    return (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => rsvp.setStatus(s.value)}
                        aria-pressed={active}
                        className={`relative min-h-[48px] text-[12px] tracking-[0.04em] cursor-pointer ${i > 0 ? "border-l" : ""}`}
                        style={{ borderColor: tokens.hairlineStrong, color: active ? tokens.paper : tokens.ink }}
                      >
                        {active && (
                          <motion.span
                            layoutId="ea-folio-status"
                            className="absolute inset-0"
                            style={{ backgroundColor: tokens.ink }}
                            transition={{ duration: 0.5, ease: FOLIO_EASE }}
                          />
                        )}
                        <span className="relative">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-[auto_1fr] items-end gap-6">
                {rsvp.status !== "NOT_ATTENDING" && (
                  <div>
                    <Label>Jumlah Tamu</Label>
                    <div className="mt-2 flex items-center border-b" style={{ borderColor: tokens.hairlineStrong }}>
                      <button
                        type="button"
                        onClick={() => rsvp.setCount((c) => Math.max(1, c - 1))}
                        aria-label="Kurangi jumlah tamu"
                        className="flex h-11 w-10 items-center justify-center cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" strokeWidth={1.25} />
                      </button>
                      <span className="w-8 text-center text-xl font-light tabular-nums" style={{ fontFamily: tokens.headingFont }} aria-live="polite">
                        {rsvp.count}
                      </span>
                      <button
                        type="button"
                        onClick={() => rsvp.setCount((c) => Math.min(10, c + 1))}
                        aria-label="Tambah jumlah tamu"
                        className="flex h-11 w-10 items-center justify-center cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.25} />
                      </button>
                    </div>
                  </div>
                )}
                <label className={`block ${rsvp.status === "NOT_ATTENDING" ? "col-span-2" : ""}`}>
                  <Label>No. WhatsApp (Opsional)</Label>
                  <input
                    value={rsvp.phone}
                    onChange={(e) => rsvp.setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    inputMode="tel"
                    autoComplete="tel"
                    className={`${fieldCls} tabular-nums`}
                    style={fieldStyle}
                  />
                </label>
              </div>

              <label className="block">
                <Label>Ucapan &amp; Doa Restu</Label>
                <textarea
                  rows={3}
                  value={rsvp.message}
                  onChange={(e) => rsvp.setMessage(e.target.value)}
                  placeholder="Tuliskan ucapan hangat dan doa terbaik untuk kedua mempelai..."
                  className={`${fieldCls} resize-none leading-relaxed`}
                  style={fieldStyle}
                />
              </label>

              {rsvp.error && (
                <p role="alert" className="text-[13px] text-[#9A3B2E]">
                  {rsvp.error}
                </p>
              )}

              <button
                type="submit"
                disabled={rsvp.submitting}
                className="group flex min-h-[56px] w-full items-center justify-between px-6 text-[12px] uppercase tracking-[0.24em] cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: tokens.ink, color: tokens.paper }}
              >
                {rsvp.submitting ? "Mengirim..." : "Kirim Konfirmasi & Doa"}
                <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" strokeWidth={1.25} />
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function GuestbookSection({ index, wishes }: { index: string; wishes: Wish[] }) {
  const { tokens, reduced } = useFolio();
  const [visible, setVisible] = useState(6);
  const shown = wishes.slice(0, visible);
  const tilts = [-1.4, 0.9, -0.6, 1.3, -1, 0.5];
  const statusText = (s: string) => (s === "ATTENDING" ? "Hadir" : s === "NOT_ATTENDING" ? "Berhalangan" : "Ragu");

  return (
    <section className="px-6 py-20 @3xl:px-14 @3xl:py-28" style={{ backgroundColor: tokens.paperDeep }}>
      <SectionHead index={index} kicker={`${wishes.length} Ucapan`} title="Catatan" italic="dari para tamu" />
      {wishes.length === 0 ? (
        <Reveal className="mt-12">
          <p className="text-2xl italic font-light" style={{ fontFamily: tokens.headingFont, color: tokens.muted }}>
            Jadilah tamu pertama yang mengirimkan ucapan.
          </p>
        </Reveal>
      ) : (
        <>
          <ul className="mt-14 columns-1 gap-6 @xl:columns-2">
            <AnimatePresence initial={false}>
              {shown.map((w, i) => (
                <motion.li
                  key={w.id}
                  layout={!reduced}
                  initial={reduced ? false : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, ease: FOLIO_EASE, delay: Math.min(i, 5) * 0.04 }}
                  className="mb-6 break-inside-avoid"
                >
                  <div
                    className="relative px-6 pb-6 pt-8"
                    style={{
                      backgroundColor: tokens.paper,
                      border: `1px solid ${tokens.hairline}`,
                      transform: reduced ? undefined : `rotate(${tilts[i % tilts.length]}deg)`,
                      boxShadow: "0 1px 0 rgba(28,27,26,0.04), 0 18px 30px -28px rgba(28,27,26,0.5)",
                    }}
                  >
                    {/* Washi tape */}
                    <span
                      className="absolute left-1/2 top-0 h-5 w-20 -translate-x-1/2 -translate-y-1/2"
                      style={{ backgroundColor: hexWithAlpha(tokens.accent, 0.28), transform: `translate(-50%,-50%) rotate(${i % 2 ? 3 : -2}deg)` }}
                      aria-hidden="true"
                    />
                    <span
                      className="block text-5xl leading-[0.5] font-light"
                      style={{ fontFamily: tokens.headingFont, color: tokens.accent }}
                      aria-hidden="true"
                    >
                      &ldquo;
                    </span>
                    {w.message ? (
                      <p className="mt-3 text-[17px] italic font-light leading-[1.55]" style={{ fontFamily: tokens.headingFont }}>
                        {w.message}
                      </p>
                    ) : (
                      <p className="mt-3 text-[15px] italic" style={{ color: tokens.muted, fontFamily: tokens.headingFont }}>
                        Turut berbahagia.
                      </p>
                    )}
                    <div className="mt-5 flex items-end justify-between gap-3 border-t pt-3" style={{ borderColor: tokens.hairline }}>
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">— {w.guestName}</span>
                        <span className="block text-[11px] tabular-nums" style={{ color: tokens.muted }}>
                          {formatWishDate(w.submittedAt)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[10px] uppercase tracking-[0.2em]" style={{ color: tokens.muted }}>
                        {statusText(w.status)}
                      </span>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {visible < wishes.length && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setVisible((v) => v + 6)}
                className="min-h-[44px] border-b text-[11px] uppercase tracking-[0.22em] cursor-pointer"
                style={{ borderColor: tokens.ink }}
              >
                Lihat ucapan lainnya ({wishes.length - visible})
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function GiftSection({
  index,
  data,
  notify,
}: {
  index: string;
  data: InvitationRenderData;
  notify: (msg: string) => void;
}) {
  const { tokens, reduced } = useFolio();
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!data.bankAccountNo) return;
    const digits = data.bankAccountNo.replace(/\D/g, "");
    const ok = await copyText(digits.length >= 5 ? digits : data.bankAccountNo);
    if (ok) {
      setCopied(true);
      notify("Nomor rekening disalin");
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      notify("Salin manual: " + data.bankAccountNo);
    }
  }

  return (
    <section className="px-6 py-20 @3xl:px-14 @3xl:py-28">
      <SectionHead index={index} kicker="Amplop Digital" title="Tanda" italic="kasih" />
      <Reveal className="mt-6 max-w-md">
        <p className="text-[15px] leading-[1.8]" style={{ color: tokens.muted }}>
          Doa restu Anda adalah karunia terindah. Bagi yang ingin mengirimkan tanda kasih secara digital:
        </p>
      </Reveal>

      <div className="mt-12 grid gap-8 @3xl:grid-cols-[1.4fr_1fr] @3xl:items-start">
        {data.bankAccountNo && (
          <Reveal>
            <motion.button
              type="button"
              onClick={handleCopy}
              whileTap={reduced ? undefined : { scale: 0.985 }}
              className="relative block aspect-[1.586] w-full overflow-hidden p-6 text-left cursor-pointer"
              style={{
                backgroundColor: tokens.isDark ? tokens.paperDeep : "#1C1B1A",
                color: "#F6F1E7",
                boxShadow: "0 30px 50px -36px rgba(28,27,26,0.7)",
              }}
              aria-label={`Salin nomor rekening ${data.bankAccountNo}`}
            >
              <div className="ea-grain-overlay ea-grain-overlay--dark absolute inset-0" aria-hidden="true" />
              <span
                className="pointer-events-none absolute -right-10 -top-12 text-[11rem] leading-none italic font-light opacity-[0.07]"
                style={{ fontFamily: tokens.headingFont }}
                aria-hidden="true"
              >
                &amp;
              </span>
              <span className="relative flex h-full flex-col justify-between">
                <span className="flex items-start justify-between">
                  <span className="text-[10px] font-medium uppercase tracking-[0.28em] opacity-75">
                    {data.bankName || "Transfer Bank"}
                  </span>
                  {/* Chip */}
                  <svg viewBox="0 0 40 30" className="h-7 w-9" aria-hidden="true">
                    <rect x="0.5" y="0.5" width="39" height="29" rx="4" fill={tokens.accent} fillOpacity="0.85" stroke="#000" strokeOpacity="0.2" />
                    <path d="M0 10h13M0 20h13M27 10h13M27 20h13M13 0v30M27 0v30" stroke="#000" strokeOpacity="0.22" />
                  </svg>
                </span>
                <span>
                  <span className="block text-[clamp(1.25rem,6cqw,1.9rem)] font-light tracking-[0.12em] tabular-nums">
                    {data.bankAccountNo}
                  </span>
                  <span className="mt-4 flex items-end justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-[9px] uppercase tracking-[0.26em] opacity-55">Atas Nama</span>
                      <span className="mt-1 block truncate text-[13px]">{data.bankAccountName || "—"}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 border-b border-white/40 pb-0.5 text-[10px] uppercase tracking-[0.22em]">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={copied ? "c" : "n"}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.3, ease: FOLIO_EASE }}
                        >
                          {copied ? "Tersalin" : "Ketuk untuk salin"}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                  </span>
                </span>
              </span>
            </motion.button>
          </Reveal>
        )}

        {data.qrisImageUrl && (
          <Reveal delay={0.12}>
            <figure className="border p-5" style={{ borderColor: tokens.hairlineStrong }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.qrisImageUrl}
                alt="QRIS Amplop Digital"
                loading="lazy"
                className="mx-auto aspect-square w-full max-w-[220px] bg-white object-contain p-2"
              />
              <figcaption className="mt-4 flex items-center justify-between">
                <Label>QRIS</Label>
                <span className="text-[12px]" style={{ color: tokens.muted }}>
                  Pindai QRIS untuk Amplop Digital
                </span>
              </figcaption>
            </figure>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function ClosingSection({
  data,
  coupleTitle,
  personalizedGuest,
  templateName,
}: {
  data: InvitationRenderData;
  coupleTitle: string;
  personalizedGuest?: PersonalizedGuestInfo | null;
  templateName: string;
}) {
  const { tokens } = useFolio();
  return (
    <footer className="px-6 pb-32 pt-20 @3xl:px-14 @3xl:pb-24 @3xl:pt-28">
      {personalizedGuest?.qrDataUrl && (
        <Reveal className="mb-20">
          <div className="grid grid-cols-[1fr_auto] border" style={{ borderColor: tokens.hairlineStrong }}>
            <div className="flex flex-col justify-between p-5">
              <div>
                <Label>Kartu Check-In Personal</Label>
                <p className="mt-3 text-2xl font-light leading-tight" style={{ fontFamily: tokens.headingFont }}>
                  {personalizedGuest.name}
                </p>
              </div>
              <p className="mt-6 text-[12px] leading-relaxed" style={{ color: tokens.muted }}>
                Tunjukkan QR ini di meja penerima tamu
              </p>
            </div>
            <div className="border-l border-dashed p-4" style={{ borderColor: tokens.hairlineStrong }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={personalizedGuest.qrDataUrl}
                alt={`QR Check-in ${personalizedGuest.name}`}
                loading="lazy"
                className="h-32 w-32 bg-white p-1.5 @3xl:h-40 @3xl:w-40"
              />
            </div>
          </div>
        </Reveal>
      )}

      <Reveal>
        <div className="h-px w-full" style={{ backgroundColor: tokens.hairlineStrong }} />
        <p className="mx-auto mt-14 max-w-lg text-center text-[15px] leading-[1.9]" style={{ color: tokens.muted }}>
          {data.closingMessage ||
            "Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir serta memberikan doa restu."}
        </p>
        <p className="mt-10 text-center text-[10px] uppercase tracking-[0.3em]" style={{ color: tokens.muted }}>
          Kami yang berbahagia
        </p>
      </Reveal>
      <Parallax distance={-40}>
        <p
          className="mt-5 text-center text-[clamp(2.6rem,11cqw,5rem)] leading-[0.95] italic font-light"
          style={{ fontFamily: tokens.headingFont }}
        >
          {coupleTitle}
        </p>
      </Parallax>
      <div className="mt-20 flex items-center justify-between border-t pt-4 text-[10px] uppercase tracking-[0.22em]" style={{ borderColor: tokens.hairline, color: tokens.muted }}>
        <span>Dibuat dengan cinta di EverAfter</span>
        <span>{templateName}</span>
      </div>
    </footer>
  );
}
