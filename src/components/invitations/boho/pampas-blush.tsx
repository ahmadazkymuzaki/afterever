"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownCircle,
  Copy,
  Gift,
  Heart,
  Home,
  Image as ImageIcon,
  Mail,
  MapPin,
  PauseCircle,
  Video,
} from "lucide-react";
import { resolveEffectiveMotionProfile } from "@/lib/invitations/motion-engine";
import { getQuranVerseById, getQuranVerseByUrl } from "@/lib/invitations/music-library";
import { buildGoogleCalendarUrl, buildMapsUrl, formatDateLongId } from "@/lib/invitations/event-calendar";
import type {
  InvitationRenderData,
  PersonalizedGuestInfo,
  StudioCustomization,
  StudioSectionKey,
  TemplateDefinition,
} from "@/lib/invitations/types";
import {
  DEFAULT_SECTION_ORDER,
  hexWithAlpha,
  isSafeExternalHttpUrl,
  resolveFontFamilyCss,
  suggestReadableTextColor,
} from "@/lib/invitations/types";
import { InvitationMusicPlayer } from "../invitation-music-player";
import { SmoothScroll, smoothScrollTo, useSmoothScrollLock } from "@/components/motion/smooth-scroll";
import { CursorGlow } from "@/components/motion/cursor-glow";
import { FolioLightbox } from "../editorial/folio-lightbox";
import { copyText, useCountdown, useRsvp, type InvitationMode, type RsvpStatus } from "../shared/use-invitation-core";
import { FrameSpray, PampasCorner } from "./pampas-ornaments";

export interface PampasBlushProps {
  template: TemplateDefinition;
  data: InvitationRenderData;
  studioConfig: StudioCustomization;
  mode: InvitationMode;
  personalizedGuest?: PersonalizedGuestInfo | null;
  onlyRsvp?: boolean;
  contained?: boolean;
  openingResetKey?: number;
  motionReplayKey?: number;
}

const EASE = [0.22, 1, 0.36, 1] as const;

interface Theme {
  paper: string;
  brown: string;
  brownText: string;
  script: string;
  ink: string;
  muted: string;
  card: string;
  scriptFont: string;
  bodyFont: string;
}

interface Ctx {
  theme: Theme;
  reduced: boolean;
  scrollerRef?: RefObject<HTMLDivElement | null>;
}

const PampasContext = createContext<Ctx | null>(null);
function usePampas(): Ctx {
  const c = useContext(PampasContext);
  if (!c) throw new Error("usePampas outside provider");
  return c;
}

/** Gentle fade-up when a block scrolls into view. */
function FadeUp({ children, className, style, delay = 0 }: { children: ReactNode; className?: string; style?: CSSProperties; delay?: number }) {
  const { reduced, scrollerRef } = usePampas();
  if (reduced) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2, root: scrollerRef }}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function ScriptTitle({ children, className, light = false }: { children: ReactNode; className?: string; light?: boolean }) {
  const { theme } = usePampas();
  return (
    <h2
      className={`text-center text-[2.6rem] leading-[1.05] ${className ?? ""}`}
      style={{ fontFamily: theme.scriptFont, color: light ? "#FFFFFF" : theme.script }}
    >
      {children}
    </h2>
  );
}

function BrownButton({
  children,
  href,
  onClick,
  icon,
  type = "button",
  disabled,
}: {
  children: ReactNode;
  href?: string | null;
  onClick?: () => void;
  icon?: ReactNode;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const { theme } = usePampas();
  const cls =
    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-5 py-2.5 text-[14px] font-semibold shadow-[0_6px_14px_-8px_rgba(70,45,30,0.6)] transition-transform duration-300 active:scale-[0.97] disabled:opacity-60";
  const style = { backgroundColor: theme.brown, color: theme.brownText };
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls} style={style}>
        {icon}
        {children}
      </a>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${cls} cursor-pointer`} style={style}>
      {icon}
      {children}
    </button>
  );
}

/** Circular portrait with a thin gold ring and a dried-flower spray at the lower right. */
function RingPhoto({ src, alt, size = 250 }: { src: string | null; alt: string; size?: number }) {
  const { theme } = usePampas();
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full p-[6px]"
        style={{ background: "linear-gradient(135deg, #E9D7B6, #C7A777 45%, #EADBC0 70%, #B8955F)" }}
      >
        <div className="h-full w-full overflow-hidden rounded-full" style={{ backgroundColor: theme.card }}>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-6xl" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
              {alt.charAt(0)}
            </div>
          )}
        </div>
      </div>
      <FrameSpray className="pointer-events-none absolute -bottom-[8%] -right-[14%] h-[72%] w-[58%]" />
    </div>
  );
}

// ---------------------------------------------------------------------------

export function PampasBlush({
  template,
  data,
  studioConfig,
  mode,
  personalizedGuest,
  onlyRsvp = false,
  contained = false,
  openingResetKey = 0,
  motionReplayKey = 0,
}: PampasBlushProps) {
  const osReduced = useReducedMotion();
  const motionProfile = useMemo(
    () => resolveEffectiveMotionProfile(template, studioConfig, Boolean(osReduced)),
    [template, studioConfig, osReduced]
  );
  const reduced = motionProfile.reduced;

  const theme: Theme = useMemo(() => {
    const brown = studioConfig.buttonColor || data.settings.primaryColor || template.palette.primary;
    return {
      paper: data.settings.backgroundColor || template.palette.background,
      brown,
      brownText: suggestReadableTextColor(brown),
      script: studioConfig.secondaryColor || template.palette.secondary,
      ink: studioConfig.textColor || template.palette.text,
      muted: template.palette.mutedText,
      card: template.palette.surface,
      scriptFont: resolveFontFamilyCss(template.typography.scriptFont || "Allura", "heading"),
      bodyFont: resolveFontFamilyCss(data.settings.fontBody || template.typography.bodyFont, "body"),
    };
  }, [template, data.settings, studioConfig]);

  const [opened, setOpened] = useState(onlyRsvp);
  const [musicStarted, setMusicStarted] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(false);
  const toastTimer = useRef<number | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  useEffect(() => {
    if (openingResetKey > 0) {
      setOpened(onlyRsvp);
      setMusicStarted(false);
      setAutoScroll(false);
      scrollerRef.current?.scrollTo({ top: 0 });
    }
  }, [openingResetKey, onlyRsvp]);

  useSmoothScrollLock(!opened);
  useSmoothScrollLock(lightboxIdx !== null);

  // Lock the page behind the cover.
  useEffect(() => {
    if (contained || opened) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [contained, opened]);

  // Slow auto-scroll (common in Indonesian invitations). Any manual gesture stops it.
  useEffect(() => {
    if (!autoScroll || reduced) return;
    const target: HTMLElement | Window = contained && scrollerRef.current ? scrollerRef.current : window;
    let raf = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      carry += dt * 0.045; // ~45px per second
      const step = Math.floor(carry);
      if (step > 0) {
        carry -= step;
        const el = target instanceof Window ? document.scrollingElement : target;
        if (el) {
          const before = el.scrollTop;
          el.scrollTop = before + step;
          if (el.scrollTop === before) {
            setAutoScroll(false);
            return;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const stop = () => setAutoScroll(false);
    target.addEventListener("wheel", stop, { passive: true });
    target.addEventListener("touchstart", stop, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      target.removeEventListener("wheel", stop);
      target.removeEventListener("touchstart", stop);
    };
  }, [autoScroll, reduced, contained]);

  const rsvp = useRsvp(data, mode, personalizedGuest, notify);
  const targetDateIso = data.akadDate || data.receptionDate;
  const countdown = useCountdown(targetDateIso);

  const effectiveMusicEnabled = data.settings.enableMusic && studioConfig.musicMode !== "none";
  const quranVerse = useMemo(() => {
    if (studioConfig.musicMode === "quran") {
      return getQuranVerseById(studioConfig.quranVerseId) ?? getQuranVerseByUrl(data.musicUrl);
    }
    // Islamic greeting → show the customary Ar-Rum 21 like printed Indonesian invitations do.
    return /assalam/i.test(studioConfig.greetingTitle) ? getQuranVerseById("ar-rum-21") : undefined;
  }, [studioConfig.musicMode, studioConfig.quranVerseId, studioConfig.greetingTitle, data.musicUrl]);

  const coverPhoto = data.coverImageUrl || data.media[0]?.url || template.heroPhotoUrl || null;
  const first = (n: string) => n.trim().split(/\s+/)[0] || n;
  const p1 = first(data.partner1FullName);
  const p2 = first(data.partner2FullName);

  const storyItems = useMemo(
    () =>
      (data.loveStory || "")
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((story, idx) => {
          const m = story.match(/^([^(—–-]+?)\s*(?:\(([^)]+)\))?\s*[—–-]\s*(.+)$/s);
          return { title: m?.[1]?.trim() || `Cerita ${idx + 1}`, when: m?.[2]?.trim() || "", body: m?.[3]?.trim() || story };
        }),
    [data.loveStory]
  );

  const ctx = useMemo<Ctx>(
    () => ({ theme, reduced, scrollerRef: contained ? scrollerRef : undefined }),
    [theme, reduced, contained]
  );

  const orderedSections: StudioSectionKey[] =
    studioConfig.sectionOrder.length > 0 ? studioConfig.sectionOrder : DEFAULT_SECTION_ORDER;

  const goTo = (id: string) => {
    const el = (contained ? scrollerRef.current : document)?.querySelector(`[data-pb-section="${id}"]`);
    if (!el) return;
    setAutoScroll(false);
    if (!contained && smoothScrollTo(el as HTMLElement)) return;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const heroCalendarUrl = buildGoogleCalendarUrl({
    title: `Pernikahan ${data.partner1FullName} & ${data.partner2FullName}`,
    dateIso: targetDateIso,
    timeText: data.akadDate ? data.akadTime : data.receptionTime,
    venue: data.akadDate ? data.akadVenue : data.receptionVenue,
    address: data.akadDate ? data.akadAddress : data.receptionAddress,
  });

  const renderSection = (key: StudioSectionKey) => {
    if (onlyRsvp && key !== "rsvp" && key !== "guestbook") return null;
    switch (key) {
      case "hero":
        return (
          <section key="hero" data-pb-section="hero" className="relative overflow-hidden px-6 pb-16 pt-14 text-center">
            <FadeUp>
              <RingPhoto src={coverPhoto} alt={`${p1} & ${p2}`} size={240} />
            </FadeUp>
            <FadeUp delay={0.1}>
              <h1 className="mt-10 text-[2.75rem] leading-[1.05]" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
                The Wedding of {p1} &amp; {p2}
              </h1>
            </FadeUp>
            {quranVerse && (
              <FadeUp delay={0.15} className="mx-auto mt-6 max-w-sm">
                <p dir="rtl" lang="ar" className="text-[17px] leading-[2]">
                  {quranVerse.arabicText}
                </p>
                <p className="mt-5 text-[14px] leading-[1.75]">{quranVerse.indonesianTranslation}</p>
                <p className="mt-5 text-[13px] font-bold">- {quranVerse.surahName} -</p>
              </FadeUp>
            )}
            {data.settings.showCountdown && targetDateIso && (
              <FadeUp delay={0.2} className="mt-9 flex justify-center gap-3">
                {[
                  { v: countdown.days, l: "Hari" },
                  { v: countdown.hours, l: "Jam" },
                  { v: countdown.mins, l: "Menit" },
                  { v: countdown.secs, l: "Detik" },
                ].map((u) => (
                  <div
                    key={u.l}
                    className="flex h-[74px] w-[64px] flex-col items-center justify-center rounded-xl shadow-[0_8px_16px_-10px_rgba(70,45,30,0.6)]"
                    style={{ backgroundColor: theme.brown, color: theme.brownText }}
                  >
                    <span className="text-[22px] font-semibold tabular-nums leading-none">{pad2(u.v)}</span>
                    <span className="mt-1.5 text-[9px] uppercase tracking-[0.12em] opacity-85">{u.l}</span>
                  </div>
                ))}
              </FadeUp>
            )}
            {data.settings.showCountdown && targetDateIso && (
              <FadeUp delay={0.25} className="mt-5">
                {heroCalendarUrl && (
                  <a
                    href={heroCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center text-[13px] font-semibold underline underline-offset-4"
                    style={{ color: theme.script }}
                  >
                    Simpan ke Kalender
                  </a>
                )}
              </FadeUp>
            )}
          </section>
        );

      case "greeting":
        return (
          <section key="greeting" className="px-7 pt-4 pb-2 text-center">
            <FadeUp>
              <p className="text-[19px]" style={{ color: theme.script }}>
                {studioConfig.greetingTitle}
              </p>
              <p className="mx-auto mt-5 max-w-md text-[14px] leading-[1.8]">{studioConfig.greetingBody}</p>
            </FadeUp>
          </section>
        );

      case "couple":
        return (
          <section key="couple" data-pb-section="couple" className="space-y-16 px-6 py-14 text-center">
            {[
              { name: data.partner1FullName, parents: data.partner1Parents, photo: data.partner1PhotoUrl },
              { name: data.partner2FullName, parents: data.partner2Parents, photo: data.partner2PhotoUrl },
            ].map((p, i) => (
              <FadeUp key={i}>
                <RingPhoto src={p.photo} alt={p.name} size={230} />
                <h3 className="mt-9 text-[2.4rem] leading-tight" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
                  {p.name}
                </h3>
                {p.parents && <p className="mx-auto mt-3 max-w-xs text-[14px] leading-[1.75]">{p.parents}</p>}
                {i === 0 && (
                  <p className="mt-12 text-[3rem] leading-none" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
                    &amp;
                  </p>
                )}
              </FadeUp>
            ))}
          </section>
        );

      case "events": {
        const events = [
          { k: "akad", title: data.akadTitle || "Akad Nikah", dateIso: data.akadDate, time: data.akadTime, venue: data.akadVenue, address: data.akadAddress },
          { k: "resepsi", title: data.receptionTitle || "Resepsi Pernikahan", dateIso: data.receptionDate, time: data.receptionTime, venue: data.receptionVenue, address: data.receptionAddress },
        ].filter((e) => e.dateIso || e.venue);
        const embedQuery = [events[0]?.venue, events[0]?.address].filter(Boolean).join(", ");
        return (
          <section key="events" data-pb-section="events" className="relative">
            {/* Save the date photo band with a soft wave edge */}
            <div className="relative overflow-hidden" style={{ backgroundColor: theme.brown }}>
              <svg viewBox="0 0 375 40" preserveAspectRatio="none" className="absolute inset-x-0 top-0 z-10 h-10 w-full" aria-hidden="true">
                <path d="M0 0 H375 V18 C320 36 260 4 190 20 C120 36 60 6 0 24 Z" fill={theme.paper} />
                <path d="M0 24 C60 6 120 36 190 20 C260 4 320 36 375 18" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" />
              </svg>
              {coverPhoto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverPhoto} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-45 mix-blend-luminosity" />
              )}
              <div className="absolute inset-0" style={{ backgroundColor: hexWithAlpha(theme.brown, 0.45) }} />
              <div className="relative flex min-h-[360px] items-center justify-center px-6 pt-10">
                <FadeUp>
                  <ScriptTitle light className="text-[3rem]">
                    Save The Date Acara
                  </ScriptTitle>
                </FadeUp>
              </div>
            </div>

            <div className="relative -mt-14 space-y-6 px-5 pb-10">
              {events.map((ev, i) => {
                const maps = buildMapsUrl(data.googleMapsUrl, ev.venue, ev.address);
                return (
                  <FadeUp key={ev.k} delay={i * 0.08}>
                    <article className="rounded-2xl px-6 py-8 text-center shadow-[0_14px_30px_-18px_rgba(70,45,30,0.55)]" style={{ backgroundColor: theme.card }}>
                      <h3 className="text-[2.4rem] leading-none" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
                        {ev.title}
                      </h3>
                      {ev.dateIso && <p className="mt-5 text-[17px] font-bold">{formatDateLongId(ev.dateIso)}</p>}
                      {ev.time && <p className="mt-1.5 text-[14px]">Pukul {ev.time}</p>}
                      <div className="mx-auto my-5 h-px w-16" style={{ backgroundColor: hexWithAlpha(theme.brown, 0.5) }} />
                      {ev.venue && <p className="text-[15px] font-bold">{ev.venue}</p>}
                      {ev.address && <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: theme.muted }}>{ev.address}</p>}
                      {maps && (
                        <div className="mt-6">
                          <BrownButton href={maps} icon={<MapPin className="h-4 w-4" />}>
                            Maps Lokasi Acara
                          </BrownButton>
                        </div>
                      )}
                    </article>
                  </FadeUp>
                );
              })}

              <FadeUp className="pt-4 text-center">
                <p className="mx-auto max-w-sm text-[14px] leading-[1.8]">
                  Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
                </p>
              </FadeUp>

              {embedQuery && (
                <FadeUp className="overflow-hidden rounded-xl border-4 border-white shadow-[0_10px_24px_-16px_rgba(70,45,30,0.6)]">
                  <iframe
                    title="Peta lokasi acara"
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(embedQuery)}&output=embed`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="block h-64 w-full"
                  />
                </FadeUp>
              )}

            </div>
          </section>
        );
      }

      case "loveStory":
        if (!data.settings.showLoveStory || storyItems.length === 0) return null;
        return (
          <section key="loveStory" className="relative overflow-hidden px-5 pb-14 pt-36" style={{ backgroundColor: theme.brown }}>
            <div className="absolute inset-x-0 top-0 h-28 ea-paper-texture" style={{ backgroundColor: theme.paper, borderBottomLeftRadius: "50% 30%", borderBottomRightRadius: "50% 30%" }} />
            <PampasCorner corner="tl" size={140} />
            <PampasCorner corner="tr" size={140} delay={1.2} />
            <FadeUp>
              <ScriptTitle light className="text-[3rem]">
                Our Story
              </ScriptTitle>
              <p className="mt-1 text-center text-[14px] text-white/90">Momen indah kita bersama</p>
            </FadeUp>
            <div className="mt-10 space-y-8">
              {storyItems.map((s, i) => {
                const photo = data.media.length > 0 ? data.media[(i + 1) % data.media.length]?.url : undefined;
                return (
                  <FadeUp key={i}>
                    <article className="rounded-sm p-6 text-center shadow-[0_18px_30px_-18px_rgba(40,25,15,0.7)]" style={{ backgroundColor: theme.card }}>
                      {photo && i % 2 === 0 && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo} alt={s.title} loading="lazy" className="mb-6 aspect-[4/5] w-full rounded-xl object-cover" />
                      )}
                      <h3 className="text-[20px] font-bold leading-snug">{s.title}</h3>
                      {s.when && <p className="mt-2 text-[14px]" style={{ color: theme.muted }}>{s.when}</p>}
                      <p className="mt-4 text-[14px] leading-[1.75]">{s.body}</p>
                    </article>
                  </FadeUp>
                );
              })}
            </div>
          </section>
        );

      case "gallery":
        if (!data.settings.showGallery || data.media.length === 0) return null;
        return (
          <section key="gallery" data-pb-section="gallery" className="px-4 pb-14 pt-12" style={{ backgroundColor: theme.brown }}>
            <FadeUp>
              <ScriptTitle light className="text-[3rem]">
                Our Gallery
              </ScriptTitle>
            </FadeUp>
            <div className="mt-8 grid grid-cols-5 gap-2.5">
              {data.media.map((m, i) => {
                // rhythm: narrow+wide, wide+narrow, full width
                const slot = i % 5;
                const span = slot === 4 ? "col-span-5 aspect-[16/10]" : slot === 0 || slot === 3 ? "col-span-2 aspect-[3/4]" : "col-span-3 aspect-[4/5]";
                return (
                  <FadeUp key={m.id} delay={(i % 2) * 0.06} className={span}>
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(i)}
                      aria-label={`Buka foto ${i + 1}`}
                      className="block h-full w-full overflow-hidden bg-white/20 p-1 shadow-[0_10px_20px_-14px_rgba(40,25,15,0.8)] cursor-zoom-in"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.url} alt={m.caption || `Foto ${i + 1}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]" />
                    </button>
                  </FadeUp>
                );
              })}
            </div>
          </section>
        );

      // In this theme the countdown lives in the opening; its slot shows the day's rundown instead.
      case "countdown": {
        const rows = [
          { time: data.akadTime, title: data.akadTitle || "Akad Nikah", note: data.akadVenue },
          { time: data.receptionTime, title: data.receptionTitle || "Resepsi Pernikahan", note: data.receptionVenue },
        ].filter((r) => r.time || r.note);
        if (rows.length === 0) return null;
        return (
          <section key="countdown" className="px-6 py-14">
            <FadeUp>
              <ScriptTitle>Susunan Acara</ScriptTitle>
            </FadeUp>
            <div className="relative mt-10">
              <span className="absolute bottom-0 left-1/2 top-0 w-[2px] -translate-x-1/2" style={{ backgroundColor: hexWithAlpha(theme.brown, 0.6) }} />
              <span className="absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 rounded-full" style={{ backgroundColor: theme.brown }} />
              <div className="space-y-12 pt-8">
                {rows.map((r, i) => {
                  const right = i % 2 === 1;
                  return (
                    <FadeUp key={i} className="grid grid-cols-2 items-start gap-8">
                      <div className={right ? "order-2 text-left" : "text-right"}>
                        <p className="text-[17px] font-bold leading-snug" style={{ color: theme.script }}>
                          {r.title}
                        </p>
                        <div className={`my-2 h-px border-t border-dashed ${right ? "mr-6" : "ml-6"}`} style={{ borderColor: hexWithAlpha(theme.brown, 0.6) }} />
                        {r.note && <p className="text-[13px] leading-relaxed" style={{ color: theme.muted }}>{r.note}</p>}
                      </div>
                      <div className={right ? "order-1 text-right" : "text-left"}>
                        <p className="text-[22px] tabular-nums" style={{ color: theme.script }}>
                          {(r.time || "").split(/\s*[-–]\s*/)[0]}
                        </p>
                      </div>
                    </FadeUp>
                  );
                })}
              </div>
            </div>
          </section>
        );
      }

      case "rsvp":
        if (!data.settings.showRsvp) return null;
        return (
          <section key="rsvp" data-pb-section="rsvp" className="px-5 py-14">
            <FadeUp>
              <ScriptTitle>Konfirmasi Kehadiran</ScriptTitle>
              <p className="mx-auto mt-3 max-w-sm text-center text-[14px] leading-relaxed">
                Mohon konfirmasikan kehadiran serta tuliskan doa restu Anda.
              </p>
              {mode !== "live" && (
                <p className="mt-2 text-center text-[12px] font-semibold" style={{ color: theme.script }}>
                  Mode Simulasi {mode === "demo" ? "Demo Read-Only" : "Creative Studio"} — data tidak tersimpan ke database.
                </p>
              )}
            </FadeUp>
            <FadeUp className="mt-8">
              {rsvp.submitted ? (
                <div className="rounded-2xl bg-white/80 p-8 text-center shadow-sm">
                  <Heart className="mx-auto h-7 w-7" style={{ color: theme.brown }} />
                  <p className="mt-3 text-[2rem]" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
                    Terima kasih
                  </p>
                  <p className="mt-1 text-[14px]">Konfirmasi & doa restu Anda telah kami terima.</p>
                  <button type="button" onClick={() => rsvp.setSubmitted(false)} className="mt-4 min-h-[44px] text-[13px] font-semibold underline cursor-pointer" style={{ color: theme.script }}>
                    Kirim Ucapan Lainnya
                  </button>
                </div>
              ) : (
                <form onSubmit={rsvp.submit} className="space-y-5 text-center">
                  {(
                    [
                      { label: "Nama", node: <input required value={rsvp.guestName} onChange={(e) => rsvp.setGuestName(e.target.value)} placeholder="Nama lengkap Anda" autoComplete="name" className="pb-input" /> },
                      { label: "Ucapan", node: <textarea rows={4} value={rsvp.message} onChange={(e) => rsvp.setMessage(e.target.value)} placeholder="Tuliskan ucapan dan doa terbaik untuk kedua mempelai..." className="pb-input resize-y py-3" /> },
                      {
                        label: "Kehadiran",
                        node: (
                          <select value={rsvp.status} onChange={(e) => rsvp.setStatus(e.target.value as RsvpStatus)} className="pb-input">
                            <option value="ATTENDING">Hadir</option>
                            <option value="MAYBE">Masih Ragu</option>
                            <option value="NOT_ATTENDING">Tidak Hadir</option>
                          </select>
                        ),
                      },
                      ...(rsvp.status !== "NOT_ATTENDING"
                        ? [
                            {
                              label: "Jumlah Tamu",
                              node: (
                                <select value={rsvp.count} onChange={(e) => rsvp.setCount(Number(e.target.value))} className="pb-input">
                                  {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => (
                                    <option key={n} value={n}>
                                      {n} orang
                                    </option>
                                  ))}
                                </select>
                              ),
                            },
                          ]
                        : []),
                      { label: "No. WhatsApp (Opsional)", node: <input value={rsvp.phone} onChange={(e) => rsvp.setPhone(e.target.value)} placeholder="0812xxxxxxxx" inputMode="tel" className="pb-input" /> },
                    ] as Array<{ label: string; node: ReactNode }>
                  ).map((f) => (
                    <label key={f.label} className="block">
                      <span className="mb-2 block text-[14px]">{f.label}</span>
                      {f.node}
                    </label>
                  ))}
                  {rsvp.error && (
                    <p role="alert" className="text-[13px] text-[#A3402F]">
                      {rsvp.error}
                    </p>
                  )}
                  <div className="pt-2">
                    <BrownButton type="submit" disabled={rsvp.submitting}>
                      {rsvp.submitting ? "Mengirim..." : "Kirim"}
                    </BrownButton>
                  </div>
                </form>
              )}
            </FadeUp>
          </section>
        );

      case "guestbook": {
        if (!data.settings.showGuestbook) return null;
        const attending = rsvp.wishes.filter((w) => w.status === "ATTENDING").length;
        return (
          <section key="guestbook" className="px-5 pb-14">
            <FadeUp>
              <div className="rounded-lg bg-white/90 p-5 shadow-[0_10px_24px_-18px_rgba(70,45,30,0.6)]">
                <p className="flex items-center gap-2 text-[13px]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#4A7FD1]" /> {rsvp.wishes.length} Total Ucapan
                </p>
                <p className="mt-1 flex items-center gap-2 text-[13px]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#4FA36B]" /> {attending} Orang Menyatakan Hadir
                </p>
                <div className="mt-4 max-h-80 space-y-3 overflow-y-auto pr-1">
                  {rsvp.wishes.length === 0 && <p className="py-6 text-center text-[13px]" style={{ color: theme.muted }}>Jadilah tamu pertama yang mengirimkan ucapan.</p>}
                  {rsvp.wishes.map((w) => (
                    <div key={w.id} className="rounded-md p-3" style={{ backgroundColor: hexWithAlpha(theme.brown, 0.1) }}>
                      <p className="text-[14px] font-bold">
                        {w.guestName}{" "}
                        <span className="text-[11px] font-semibold" style={{ color: theme.script }}>
                          · {w.status === "ATTENDING" ? "Hadir" : w.status === "NOT_ATTENDING" ? "Tidak Hadir" : "Ragu"}
                        </span>
                      </p>
                      {w.message && <p className="mt-1 text-[13px] leading-relaxed">{w.message}</p>}
                      <p className="mt-1.5 text-[11px]" style={{ color: theme.muted }}>
                        {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(w.submittedAt))}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </FadeUp>
          </section>
        );
      }

      case "gift":
        if (!data.settings.showDigitalGift || !(data.bankAccountNo || data.qrisImageUrl)) return null;
        return (
          <section key="gift" data-pb-section="gift" className="relative overflow-hidden px-5 pb-14 pt-36 text-center">
            <PampasCorner corner="tl" size={150} />
            <PampasCorner corner="tr" size={150} delay={0.8} />
            <FadeUp>
              <ScriptTitle className="text-[3rem]">Titip Hadiah</ScriptTitle>
              <p className="mx-auto mt-5 max-w-sm text-[14px] leading-[1.8]">
                Doa restu Bapak/Ibu sekalian merupakan karunia yang sangat berarti bagi kami. Dan jika memberi merupakan ungkapan tanda kasih, Bapak/Ibu dapat memberi kado secara cashless. Terima kasih.
              </p>
            </FadeUp>
            {data.bankAccountNo && (
              <FadeUp className="mt-10">
                <div
                  className="relative mx-auto aspect-[1.6] w-full max-w-[330px] overflow-hidden rounded-2xl p-5 text-left shadow-[0_18px_30px_-16px_rgba(40,30,20,0.55)]"
                  style={{ background: "linear-gradient(135deg, #F7F7F5 0%, #E3E3E0 45%, #F2F2EF 70%, #D9D9D5 100%)", color: "#3A3A3A" }}
                >
                  <p className="text-right text-[15px] font-extrabold italic tracking-wide" style={{ color: "#2C4E8A" }}>
                    {data.bankName || "Transfer Bank"}
                  </p>
                  <svg viewBox="0 0 40 30" className="mt-3 h-8 w-10" aria-hidden="true">
                    <rect x="0.5" y="0.5" width="39" height="29" rx="5" fill="#E2C46F" stroke="#B89634" />
                    <path d="M0 10h13M0 20h13M27 10h13M27 20h13M13 0v30M27 0v30" stroke="#B89634" strokeWidth="1" />
                  </svg>
                  <p className="mt-3 text-[22px] font-bold tabular-nums tracking-wide">{data.bankAccountNo}</p>
                  <p className="pr-24 text-[17px] leading-snug">{data.bankAccountName}</p>
                  <button
                    type="button"
                    onClick={async () => {
                      const digits = data.bankAccountNo!.replace(/\D/g, "");
                      const ok = await copyText(digits.length >= 5 ? digits : data.bankAccountNo!);
                      notify(ok ? "Nomor rekening disalin" : `Salin manual: ${data.bankAccountNo}`);
                    }}
                    className="absolute bottom-4 right-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#9A9A9A] px-3.5 text-[13px] font-semibold text-white cursor-pointer active:scale-95 transition-transform"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              </FadeUp>
            )}
            {data.qrisImageUrl && (
              <FadeUp className="mt-8">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={data.qrisImageUrl} alt="QRIS Amplop Digital" loading="lazy" className="mx-auto h-48 w-48 rounded-xl bg-white object-contain p-2 shadow" />
                <p className="mt-2 text-[13px]">Pindai QRIS untuk Amplop Digital</p>
              </FadeUp>
            )}
          </section>
        );

      case "liveStream":
        if (!studioConfig.liveStreamUrl || !isSafeExternalHttpUrl(studioConfig.liveStreamUrl)) return null;
        return (
          <section key="liveStream" className="px-6 py-10 text-center">
            <FadeUp>
              <p className="mx-auto max-w-sm text-[14px] leading-[1.8]">
                Bagi para tamu yang berhalangan hadir karena keterbatasan jarak dan waktu, silakan menyaksikan siaran langsung acara kami.
                {studioConfig.liveStreamTime ? ` (${studioConfig.liveStreamTime})` : ""}
              </p>
              <div className="mt-5">
                <BrownButton href={studioConfig.liveStreamUrl} icon={<Video className="h-4 w-4" />}>
                  {studioConfig.liveStreamTitle || "Video Live Streaming"}
                </BrownButton>
              </div>
            </FadeUp>
          </section>
        );

      case "closing":
        return (
          <footer key="closing" className="relative overflow-hidden px-6 pb-40 pt-36 text-center">
            <PampasCorner corner="tl" size={140} />
            <PampasCorner corner="tr" size={140} delay={1.4} />
            {personalizedGuest?.qrDataUrl && (
              <FadeUp className="mx-auto mb-10 max-w-[260px] rounded-2xl bg-white/90 p-5 shadow">
                <p className="text-[13px] font-bold">Kartu Check-In Personal</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={personalizedGuest.qrDataUrl} alt={`QR Check-in ${personalizedGuest.name}`} loading="lazy" className="mx-auto mt-3 h-40 w-40" />
                <p className="mt-2 text-[14px] font-semibold">{personalizedGuest.name}</p>
                <p className="text-[11px]" style={{ color: theme.muted }}>Tunjukkan QR ini di meja penerima tamu</p>
              </FadeUp>
            )}
            <FadeUp>
              <p className="mx-auto max-w-sm text-[14px] leading-[1.8]">
                {data.closingMessage ||
                  "Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir serta memberikan doa restu."}
              </p>
              <p className="mt-8 text-[14px] font-semibold">Kami yang berbahagia</p>
              <p className="mt-2 text-[3rem] leading-tight" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
                {p1} &amp; {p2}
              </p>
              <p className="mt-10 text-[11px]" style={{ color: theme.muted }}>
                Dibuat dengan ❤️ di EverAfter • Template: {template.name}
              </p>
            </FadeUp>
            <PampasCorner corner="bl" size={130} />
            <PampasCorner corner="br" size={130} delay={0.6} />
          </footer>
        );

      default:
        return null;
    }
  };

  const navItems = [
    { id: "hero", label: "Beranda", icon: Home },
    { id: "couple", label: "Mempelai", icon: Heart },
    { id: "gallery", label: "Galeri", icon: ImageIcon, show: data.settings.showGallery && data.media.length > 0 },
    { id: "events", label: "Acara", icon: MapPin },
    { id: "gift", label: "Hadiah", icon: Gift, show: data.settings.showDigitalGift && Boolean(data.bankAccountNo || data.qrisImageUrl) },
  ].filter((n) => n.show !== false);

  return (
    <PampasContext.Provider value={ctx}>
      <div
        className={`relative w-full ${contained ? "h-full overflow-hidden rounded-2xl" : "min-h-screen"}`}
        style={{ backgroundColor: theme.paper, color: theme.ink, fontFamily: theme.bodyFont }}
      >
        <style>{`
          .pb-input { width: 100%; min-height: 46px; border-radius: 10px; border: 1px solid ${hexWithAlpha(theme.brown, 0.25)}; background: #fff; padding: 0 14px; font-size: 15px; color: ${theme.ink}; outline: none; box-shadow: 0 4px 12px -10px rgba(60,40,25,0.5); transition: border-color .25s, box-shadow .25s; }
          .pb-input:focus { border-color: ${theme.brown}; box-shadow: 0 0 0 3px ${hexWithAlpha(theme.brown, 0.18)}; }
        `}</style>
        {/* Lenis follows the auto-scroll's native scrollTop changes; any wheel input stops the auto-scroll. */}
        <SmoothScroll enabled={!contained && !onlyRsvp && studioConfig.smoothScroll !== false} />
        {opened && !contained && studioConfig.cursorGlow !== false && (
          <CursorGlow color={theme.brown} strength={0.12} className="z-[45]" />
        )}
        <div ref={scrollerRef} className={contained ? "h-full overflow-y-auto overflow-x-hidden overscroll-contain" : "overflow-x-clip"}>
          <div className="ea-paper-texture">
            <div className="ea-blush-wash">
              <main key={`${template.code}-${motionReplayKey}`} className="mx-auto max-w-[480px]" style={{ backgroundColor: "transparent" }}>
                {onlyRsvp && (
                  <header className="px-6 pt-12 text-center">
                    <p className="text-[13px] font-bold">{data.headline || "The Wedding Of"}</p>
                    <h1 className="mt-2 text-[2.8rem]" style={{ fontFamily: theme.scriptFont, color: theme.script }}>
                      {p1} &amp; {p2}
                    </h1>
                  </header>
                )}
                {mode === "demo" && !onlyRsvp && (
                  <p className="pt-4 text-center text-[11px] font-semibold" style={{ color: theme.script }}>
                    Live Demo {template.name} — Mode Baca Saja
                  </p>
                )}
                {orderedSections.map(renderSection)}
              </main>
            </div>
          </div>
        </div>

        {/* Bottom navigation */}
        {opened && !onlyRsvp && (
          <nav
            className={`${contained ? "absolute" : "fixed"} inset-x-0 bottom-3 z-[60] flex justify-center px-3`}
            aria-label="Navigasi undangan"
          >
            <div
              className="flex w-full max-w-[420px] items-center justify-around rounded-2xl px-2 py-1.5 shadow-[0_12px_28px_-14px_rgba(40,25,15,0.8)]"
              style={{ backgroundColor: hexWithAlpha(theme.brown, 0.96), color: theme.brownText }}
            >
              {navItems.map((n) => (
                <button key={n.id} type="button" onClick={() => goTo(n.id)} aria-label={n.label} className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-white/15 cursor-pointer">
                  <n.icon className="h-5 w-5" />
                </button>
              ))}
              {!reduced && (
                <button
                  type="button"
                  onClick={() => setAutoScroll((a) => !a)}
                  aria-pressed={autoScroll}
                  aria-label={autoScroll ? "Hentikan gulir otomatis" : "Gulir otomatis"}
                  className="flex h-11 w-11 items-center justify-center rounded-xl cursor-pointer"
                  style={{ backgroundColor: autoScroll ? "rgba(255,255,255,0.22)" : "transparent" }}
                >
                  {autoScroll ? <PauseCircle className="h-5 w-5" /> : <ArrowDownCircle className="h-5 w-5" />}
                </button>
              )}
            </div>
          </nav>
        )}

        <InvitationMusicPlayer
          enabled={effectiveMusicEnabled}
          musicUrl={data.musicUrl}
          musicTitle={data.musicTitle}
          musicMode={studioConfig.musicMode}
          musicLoop={studioConfig.musicLoop}
          musicStartSeconds={studioConfig.musicStartSeconds}
          musicAutoplayAfterOpen={studioConfig.musicAutoplayAfterOpen}
          quranVerseTitle={studioConfig.musicMode === "quran" ? quranVerse?.surahName : undefined}
          qariName={studioConfig.musicMode === "quran" ? quranVerse?.qariName : undefined}
          started={musicStarted}
          volume={studioConfig.musicVolume}
          accentColor={theme.brown}
          surfaceColor={theme.card}
          textColor={theme.ink}
          contained={contained}
          positionClassName={contained ? "absolute bottom-20 right-4 z-[61]" : "fixed bottom-20 right-4 z-[61]"}
        />

        {/* Cover */}
        <AnimatePresence>
          {!opened && (
            <motion.div
              key="pb-cover"
              className={`${contained ? "absolute" : "fixed"} inset-0 z-[70] overflow-hidden ea-paper-texture`}
              style={{ backgroundColor: theme.paper, color: theme.ink, fontFamily: theme.bodyFont }}
              exit={reduced ? { opacity: 0 } : { y: "-100%", transition: { duration: 1.1, ease: EASE } }}
            >
              <div className="ea-blush-wash absolute inset-0" />
              <PampasCorner corner="tl" size={200} />
              <PampasCorner corner="tr" size={200} delay={1} />
              <PampasCorner corner="bl" size={200} delay={0.5} />
              <PampasCorner corner="br" size={200} delay={1.5} />
              <div className="relative flex h-full flex-col items-center justify-center px-8 text-center">
                <motion.p
                  className="text-[16px] font-bold"
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
                >
                  {data.headline || "Happy Wedding"}
                </motion.p>
                <motion.div
                  className="mt-4"
                  initial={reduced ? false : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 1.2, delay: 0.35, ease: EASE }}
                >
                  <RingPhoto src={coverPhoto} alt={`${p1} & ${p2}`} size={220} />
                </motion.div>
                <motion.h1
                  className="mt-8 text-[3rem] leading-none"
                  style={{ fontFamily: theme.scriptFont, color: theme.script }}
                  initial={reduced ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1, delay: 0.7, ease: EASE }}
                >
                  {p1} &amp; {p2}
                </motion.h1>
                <motion.div
                  initial={reduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 1, delay: 1 }}
                >
                  <p className="mx-auto mt-5 max-w-xs text-[13px] leading-[1.7]">
                    Tanpa Mengurangi Rasa Hormat, Kami Mengundang Bapak/Ibu/Saudara/i untuk Hadir di Acara Kami.
                  </p>
                  <p className="mt-4 text-[14px]">{studioConfig.guestGreetingPrefix || "Kepada"}</p>
                  <p className="mt-1 text-[18px] font-bold">{personalizedGuest?.name || "Tamu Undangan"}</p>
                  <div className="mt-5">
                    <BrownButton
                      icon={<Mail className="h-4 w-4" />}
                      onClick={() => {
                        setOpened(true);
                        if (effectiveMusicEnabled && studioConfig.musicAutoplayAfterOpen !== false) setMusicStarted(true);
                      }}
                    >
                      Buka Undangan
                    </BrownButton>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <FolioLightbox
          items={data.media}
          index={lightboxIdx}
          onChange={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
          contained={contained}
          headingFont={theme.scriptFont}
          reduced={reduced}
        />

        <AnimatePresence>
          {toastMsg && (
            <motion.div
              role="status"
              className={`${contained ? "absolute" : "fixed"} inset-x-0 bottom-24 z-[90] flex justify-center px-6 pointer-events-none`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <span className="rounded-full px-4 py-2 text-[13px] font-semibold shadow-lg" style={{ backgroundColor: theme.brown, color: theme.brownText }}>
                {toastMsg}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PampasContext.Provider>
  );
}
