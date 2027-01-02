"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  CalendarPlus,
  Check,
  Copy,
  Gift,
  Home,
  Image as ImageIcon,
  Mail,
  MapPin,
  Music2,
  QrCode,
  Users,
  VolumeX,
  X,
} from "lucide-react";
import { resolveEffectiveMotionProfile } from "@/lib/invitations/motion-engine";
import { getQuranVerseById, getQuranVerseByUrl } from "@/lib/invitations/music-library";
import { buildGoogleCalendarUrl, buildMapsUrl } from "@/lib/invitations/event-calendar";
import { buildSrcSet } from "@/lib/media/image-variants";
import type {
  InvitationRenderData,
  PersonalizedGuestInfo,
  StudioCustomization,
  TemplateDefinition,
} from "@/lib/invitations/types";
import { isSafeExternalHttpUrl, resolveFontFamilyCss } from "@/lib/invitations/types";
import { InvitationMusicPlayer } from "../invitation-music-player";
import { FolioLightbox } from "../shared/invitation-lightbox";
import {
  copyText,
  useCountdown,
  useRsvp,
  type InvitationMode,
  type RsvpStatus,
} from "../shared/use-invitation-core";
import { callName, parseStory, useNotice } from "../shared/use-bespoke-shell";
import "./elegan-grey.css";

export interface EleganGreyProps {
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

const INDONESIAN_DAYS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const INDONESIAN_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function parseIndoDateParts(iso: string | null, fallbackDay = "Minggu", fallbackNum = "12", fallbackMonth = "Maret", fallbackYear = "2028") {
  if (!iso) {
    return { dayName: fallbackDay, dayNum: fallbackNum, monthName: fallbackMonth, year: fallbackYear };
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { dayName: fallbackDay, dayNum: fallbackNum, monthName: fallbackMonth, year: fallbackYear };
  }
  return {
    dayName: INDONESIAN_DAYS[d.getDay()] ?? fallbackDay,
    dayNum: String(d.getDate()),
    monthName: INDONESIAN_MONTHS[d.getMonth()] ?? fallbackMonth,
    year: String(d.getFullYear()),
  };
}

function CurvedArchLabelSvg({ text }: { text: "THE GROOM" | "THE BRIDE" }) {
  const pathId = text === "THE GROOM" ? "eg-curve-groom" : "eg-curve-bride";
  return (
    <svg
      viewBox="0 0 260 95"
      className="mx-auto block w-full max-w-[235px] select-none pointer-events-none relative z-10 -mb-7"
      aria-hidden="true"
    >
      <defs>
        <path id={pathId} d="M 24,88 A 108,108 0 0,1 236,88" />
      </defs>
      <text
        fill="#111111"
        fontSize="24"
        fontWeight="800"
        letterSpacing="5"
        style={{
          fontFamily: "var(--eg-display), Georgia, serif",
          filter: "drop-shadow(1px 2px 2px rgba(0,0,0,0.2))",
        }}
      >
        <textPath href={`#${pathId}`} startOffset="50%" textAnchor="middle">
          {text}
        </textPath>
      </text>
    </svg>
  );
}

function BankChipSvg() {
  return (
    <svg viewBox="0 0 46 34" className="w-10 h-7 mb-1.5 block" aria-hidden="true">
      <defs>
        <linearGradient id="eg-chip-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f2d98d" />
          <stop offset="50%" stopColor="#cfa84c" />
          <stop offset="100%" stopColor="#e8c872" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="44" height="32" rx="5" fill="url(#eg-chip-gold)" stroke="#b38c34" strokeWidth="1" />
      <path d="M1 12 H16 M30 12 H45 M1 22 H16 M30 22 H45 M16 1 V33 M30 1 V33" stroke="#9e7926" strokeWidth="0.9" fill="none" />
      <rect x="16" y="10" width="14" height="14" rx="2" fill="none" stroke="#9e7926" strokeWidth="0.9" />
    </svg>
  );
}

function resolveYoutubeEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !isSafeExternalHttpUrl(rawUrl)) return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.hostname.includes("youtube.com") && u.pathname.startsWith("/embed/")) {
      return u.toString();
    }
    if (u.hostname.includes("youtube.com") && u.searchParams.get("v")) {
      return `https://www.youtube.com/embed/${encodeURIComponent(u.searchParams.get("v")!)}`;
    }
    if (u.hostname === "youtu.be" && u.pathname.length > 1) {
      return `https://www.youtube.com/embed/${encodeURIComponent(u.pathname.slice(1))}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function EleganGrey({
  template,
  data,
  studioConfig,
  mode,
  personalizedGuest,
  onlyRsvp = false,
  contained = false,
  openingResetKey = 0,
}: EleganGreyProps) {
  const osReduced = useReducedMotion();
  const motionProfile = useMemo(
    () => resolveEffectiveMotionProfile(template, studioConfig, Boolean(osReduced)),
    [template, studioConfig, osReduced]
  );
  const reduced = motionProfile.reduced;

  const accentTaupe =
    studioConfig.buttonColor || data.settings.primaryColor || "#928573";
  const warmBeige =
    data.settings.backgroundColor || template.palette.background || "#E1D6C7";

  const scriptFontCss = resolveFontFamilyCss(
    template.typography.scriptFont || "Allura",
    "heading"
  );
  const bodyFontCss = resolveFontFamilyCss(
    data.settings.fontBody || "Playfair Display",
    "body"
  );
  const displayFontCss = resolveFontFamilyCss(
    data.settings.fontHeading || "Playfair Display",
    "heading"
  );

  const [opened, setOpened] = useState(onlyRsvp);
  const [musicStarted, setMusicStarted] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const [showScrollBubble, setShowScrollBubble] = useState(false);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [hideBankList, setHideBankList] = useState(false);
  const [copiedRek, setCopiedRek] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [giftModalOpen, setGiftModalOpen] = useState(false);

  const [toastMsg, notify] = useNotice(2600);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  const rsvp = useRsvp(data, mode, personalizedGuest, notify);
  const targetDateIso = data.akadDate || data.receptionDate;
  const countdown = useCountdown(targetDateIso);

  const p1Short = callName(data.partner1FullName);
  const p2Short = callName(data.partner2FullName);
  const coupleShort = `${p1Short} & ${p2Short}`;
  const guestDisplayName = personalizedGuest?.name || "Bapak/Ibu Tamu Undangan";

  useEffect(() => {
    if (openingResetKey > 0) {
      setOpened(onlyRsvp);
      setMusicStarted(false);
      setAutoScroll(false);
      setShowScrollBubble(false);
      scrollerRef.current?.scrollTo({ top: 0 });
    }
  }, [openingResetKey, onlyRsvp]);

  // Lock window scroll behind full-screen cover when not contained
  useEffect(() => {
    if (contained || opened) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [contained, opened]);

  // Hero cross-fade carouselslides
  const heroPhotos = useMemo(() => {
    const list: string[] = [];
    if (data.coverImageUrl) list.push(data.coverImageUrl);
    for (const m of data.media) {
      if (m.url && !list.includes(m.url)) list.push(m.url);
      if (list.length >= 4) break;
    }
    return list;
  }, [data.coverImageUrl, data.media]);

  useEffect(() => {
    if (!opened || heroPhotos.length <= 1 || reduced) return;
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroPhotos.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [opened, heroPhotos.length, reduced]);

  // Smooth auto-scroll (stops automatically on manual wheel/touch)
  useEffect(() => {
    if (!autoScroll || reduced) return;
    const target: HTMLElement | Window =
      contained && scrollerRef.current ? scrollerRef.current : window;
    let raf = 0;
    let last = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      carry += dt * 0.048;
      const step = Math.floor(carry);
      if (step > 0) {
        carry -= step;
        const el = target instanceof Window ? document.scrollingElement : target;
        if (el) {
          const before = el.scrollTop;
          el.scrollTop = before + step;
          if (el.scrollTop === before && dt > 0) {
            setAutoScroll(false);
            setShowScrollBubble(false);
            return;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const stopOnUserGesture = () => {
      setAutoScroll(false);
      setShowScrollBubble(false);
    };
    target.addEventListener("wheel", stopOnUserGesture, { passive: true });
    target.addEventListener("touchmove", stopOnUserGesture, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      target.removeEventListener("wheel", stopOnUserGesture);
      target.removeEventListener("touchmove", stopOnUserGesture);
    };
  }, [autoScroll, reduced, contained]);

  function triggerScrollBubble() {
    setShowScrollBubble(true);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      setShowScrollBubble(false);
    }, 3400);
  }

  function handleOpenInvitation() {
    setOpened(true);
    if (data.settings.enableMusic && studioConfig.musicMode !== "none") {
      setMusicStarted(true);
    }
    if (!reduced) {
      setAutoScroll(true);
      triggerScrollBubble();
    }
  }

  function scrollToSection(sectionId: string) {
    setAutoScroll(false);
    setShowScrollBubble(false);
    const root = contained ? scrollerRef.current : document;
    const el = root?.querySelector(`[data-eg-section="${sectionId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
  }

  // Marquee photos (duplicated for seamless infinite loop)
  const marqueePhotos = useMemo(() => {
    const base =
      data.media.length > 0
        ? data.media.map((m) => m.url)
        : [
            data.coverImageUrl,
            data.partner1PhotoUrl,
            data.partner2PhotoUrl,
          ].filter((u): u is string => Boolean(u));
    if (base.length === 0) return [];
    const padded = base.length < 4 ? [...base, ...base, ...base].slice(0, 6) : base;
    return [...padded, ...padded];
  }, [data.media, data.coverImageUrl, data.partner1PhotoUrl, data.partner2PhotoUrl]);

  // Quran verse (defaults to QS. Ar-Rum Ayat 21 as in the reference template)
  const quranVerse = useMemo(() => {
    return (
      getQuranVerseById(studioConfig.quranVerseId || "ar-rum-21") ??
      getQuranVerseByUrl(data.musicUrl) ??
      getQuranVerseById("ar-rum-21")
    );
  }, [studioConfig.quranVerseId, data.musicUrl]);

  // Event cards data
  const receptionParts = parseIndoDateParts(data.receptionDate, "Minggu", "12", "Maret", "2028");
  const akadParts = parseIndoDateParts(data.akadDate, "Jumat", "18", "Februari", "2028");
  const mapsHref = buildMapsUrl(
    data.googleMapsUrl,
    data.receptionVenue || data.akadVenue,
    data.receptionAddress || data.akadAddress
  );
  const calendarHref = buildGoogleCalendarUrl({
    title: `Pernikahan ${data.partner1FullName} & ${data.partner2FullName}`,
    dateIso: targetDateIso,
    timeText: data.akadTime || data.receptionTime,
    venue: data.akadVenue || data.receptionVenue,
    address: data.akadAddress || data.receptionAddress,
  });

  // Story items
  const storyItems = useMemo(
    () => parseStory(data.loveStory, (i) => `Kisah Cinta ${i + 1}`),
    [data.loveStory]
  );

  // Wishes summary counts
  const attendingWishesCount = useMemo(
    () => rsvp.wishes.filter((w) => w.status === "ATTENDING").length,
    [rsvp.wishes]
  );

  const youtubeEmbed = useMemo(
    () => resolveYoutubeEmbedUrl(studioConfig.liveStreamUrl),
    [studioConfig.liveStreamUrl]
  );

  const effectiveMusicEnabled =
    data.settings.enableMusic && studioConfig.musicMode !== "none";

  const fadeProps = reduced
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] as const },
      };

  if (onlyRsvp) {
    return (
      <div
        className="eg-backdrop min-h-screen py-10 px-4"
        style={
          {
            "--eg-script": scriptFontCss,
            "--eg-body": bodyFontCss,
            "--eg-display": displayFontCss,
          } as React.CSSProperties
        }
      >
        <div className="eg-mob-con eg-marble-bg p-6 rounded-xl">
          <h2
            className="eg-script text-center text-[46px] mb-4"
            style={{ color: accentTaupe }}
          >
            Kehadiran
          </h2>
          <form onSubmit={rsvp.submit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#2c2c2c] mb-1">
                Nama
              </label>
              <input
                required
                maxLength={60}
                value={rsvp.guestName}
                onChange={(e) => rsvp.setGuestName(e.target.value)}
                className="w-full h-11 rounded bg-white px-3 text-sm border border-black/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2c2c2c] mb-1">
                Ucapan &amp; Doa
              </label>
              <textarea
                rows={3}
                value={rsvp.message}
                onChange={(e) => rsvp.setMessage(e.target.value)}
                className="w-full rounded bg-white p-3 text-sm border border-black/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2c2c2c] mb-1">
                Kehadiran
              </label>
              <select
                value={rsvp.status}
                onChange={(e) => rsvp.setStatus(e.target.value as RsvpStatus)}
                className="w-full h-11 rounded bg-white px-3 text-sm border border-black/15"
              >
                <option value="ATTENDING">Hadir</option>
                <option value="NOT_ATTENDING">Tidak Hadir</option>
                <option value="MAYBE">Masih Ragu</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={rsvp.submitting}
              className="rounded-md px-7 py-2.5 text-sm text-white font-medium cursor-pointer"
              style={{ backgroundColor: accentTaupe }}
            >
              {rsvp.submitting ? "Mengirim..." : "Kirim"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollerRef}
      className={`eg-backdrop ${contained ? "eg-contained" : ""}`}
      style={
        {
          "--eg-script": scriptFontCss,
          "--eg-body": bodyFontCss,
          "--eg-display": displayFontCss,
        } as React.CSSProperties
      }
    >
      {/* Hidden EverAfter Audio / Ambient Synth Engine controlled by Bottom Pill Navbar */}
      <InvitationMusicPlayer
        enabled={effectiveMusicEnabled}
        musicUrl={data.musicUrl}
        musicTitle={data.musicTitle}
        musicMode={studioConfig.musicMode}
        musicLoop={studioConfig.musicLoop}
        musicStartSeconds={studioConfig.musicStartSeconds}
        musicAutoplayAfterOpen={true}
        started={musicStarted}
        volume={studioConfig.musicVolume}
        accentColor={accentTaupe}
        surfaceColor="#FFFFFF"
        textColor="#303333"
        contained={contained}
        positionClassName="sr-only pointer-events-none opacity-0"
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[120] rounded-full bg-[#303333] px-4 py-2 text-xs text-white shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* =================================================================
          COVER / SPLASH SCREEN
          ================================================================= */}
      <div className={`eg-awal ${opened ? "eg-closed" : ""}`}>
        {data.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.coverImageUrl}
            srcSet={buildSrcSet(data.coverImageUrl)}
            sizes="440px"
            alt={coupleShort}
            className="eg-cover-img"
          />
        )}
        <div
          className="eg-overlay"
          style={{ opacity: studioConfig.overlayOpacity ?? 0.42 }}
        />

        <div className="eg-awal-inner">
          <div className="pt-2">
            <p className="text-[14px] uppercase tracking-[0.12em] text-white/95">
              {data.headline || "The Wedding Of"}
            </p>
            <h1 className="eg-script mt-1 text-[48px] text-white drop-shadow">
              {coupleShort}
            </h1>
          </div>

          <div className="pb-2">
            <p className="text-[14px] text-white/95">
              {studioConfig.guestGreetingPrefix || "Kepada"}
            </p>
            <p className="eg-script mt-0.5 text-[34px] font-bold text-white leading-tight">
              {guestDisplayName}
            </p>
            <p className="mx-auto mt-2 mb-4 w-[84%] text-[11px] leading-relaxed text-white/90">
              Tanpa Mengurangi Rasa Hormat, Kami Mengundang Bapak/Ibu/Saudara/i
              untuk Hadir di Acara Kami.
            </p>
            <button
              type="button"
              onClick={handleOpenInvitation}
              className="eg-display inline-flex h-9 min-w-[54%] items-center justify-center gap-2 rounded-[5px] px-5 text-[14px] text-white shadow-md transition-transform hover:-translate-y-0.5 cursor-pointer"
              style={{ backgroundColor: accentTaupe }}
            >
              <Mail className="h-3.5 w-3.5" />
              Buka Undangan
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================
          MAIN CENTERED 440PX MOBILE COLUMN
          ================================================================= */}
      <div className="eg-mob-con">
        {/* SECTION 1: HERO SLIDER & COUNTDOWN */}
        <section data-eg-section="hero" className="eg-box-1">
          <div className="relative h-full w-full overflow-hidden">
            {heroPhotos.map((src, idx) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${src}-${idx}`}
                src={src}
                srcSet={buildSrcSet(src)}
                sizes="440px"
                alt={`${coupleShort} ${idx + 1}`}
                className={`eg-hero-slide ${
                  idx === heroSlideIdx ? "is-active" : ""
                }`}
              />
            ))}
            <div className="eg-overlay" />
          </div>

          <div className="absolute inset-x-0 top-[72px] z-[4] px-5 text-white">
            <p className="text-[14px] uppercase tracking-[0.12em]">
              {data.headline || "The Wedding Of"}
            </p>
            <h2 className="eg-script mt-1 text-[48px] text-white">
              {coupleShort}
            </h2>
          </div>

          {data.settings.showCountdown && (
            <div className="eg-hero-bottom-grad">
              <div className="eg-countdown-row">
                {[
                  { val: countdown.days, label: "DAYS" },
                  { val: countdown.hours, label: "HOURS" },
                  { val: countdown.mins, label: "MINUTES" },
                  { val: countdown.secs, label: "SECONDS" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="eg-countdown-card"
                    style={{ backgroundColor: accentTaupe }}
                  >
                    <span className="text-[20px] font-medium leading-tight">
                      {item.val}
                    </span>
                    <span className="mt-0.5 text-[9.5px] tracking-wider text-white/85">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* SECTION 2: OUR WEDDING, MARQUEE SLIDER & COUPLE PROFILES */}
        <section data-eg-section="couple" className="bg-white pt-7 pb-0">
          <motion.div {...fadeProps} className="px-5 text-center">
            <p className="text-[16px] tracking-[0.12em] text-black">OUR</p>
            <p className="-mt-1.5 text-[28px] tracking-[0.06em] text-black">
              WEDDING
            </p>
            <p className="mx-auto mt-3 w-[88%] text-[12.5px] leading-[1.7] text-black">
              {studioConfig.greetingBody ||
                "Atas Rahmat Tuhan Yang Maha Esa, kami bermaksud mengundang Anda di acara Kami. Merupakan suatu kehormatan dan kebahagiaan bagi kami sekeluarga, apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu pada"}
            </p>
          </motion.div>

          {/* Infinite Horizontal Photo Marquee */}
          {marqueePhotos.length > 0 && (
            <div className="eg-marquee-outer">
              <div className="eg-slider">
                <div className="eg-slide-track">
                  {marqueePhotos.map((url, idx) => (
                    <div key={`mq-${idx}`} className="eg-slide-item">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        srcSet={buildSrcSet(url)}
                        sizes="240px"
                        alt=""
                        loading="lazy"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* GROOM ROW (45% Left Info / 55% Right Arch Portrait) */}
          <motion.div
            {...fadeProps}
            className="mt-12 flex items-end justify-between"
          >
            <div className="w-[45%] px-2.5 pb-4 text-center">
              <p
                className="eg-script text-[36px] leading-none"
                style={{ color: "#9e9180" }}
              >
                {p1Short}
              </p>
              <h3 className="eg-display mt-1 text-[15.5px] font-normal text-[#2D2D2D]">
                {data.partner1FullName}
              </h3>
              <p className="my-1 text-[13px] tracking-widest text-[#2D2D2D]">
                ------------
              </p>
              {data.partner1Parents && (
                <p className="text-[11.5px] leading-[1.55] text-[#6A5D4C]">
                  {data.partner1Parents}
                </p>
              )}
              <p className="my-1 text-[13px] tracking-widest text-[#2D2D2D]">
                ------------
              </p>
            </div>

            <div className="w-[55%]">
              <CurvedArchLabelSvg text="THE GROOM" />
              <div className="eg-arch-portrait">
                {data.partner1PhotoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.partner1PhotoUrl}
                    srcSet={buildSrcSet(data.partner1PhotoUrl)}
                    sizes="250px"
                    alt={data.partner1FullName}
                    loading="lazy"
                  />
                )}
              </div>
            </div>
          </motion.div>

          {/* Marble Couple Name Divider Strip */}
          <div className="eg-marble-bg py-6 px-4 text-center border-y border-black/5">
            <p className="eg-script text-[46px] font-bold text-black">
              {coupleShort}
            </p>
          </div>

          {/* BRIDE ROW (55% Left Arch Portrait / 45% Right Info) */}
          <motion.div
            {...fadeProps}
            className="mt-9 pb-11 flex items-end justify-between"
          >
            <div className="w-[55%]">
              <CurvedArchLabelSvg text="THE BRIDE" />
              <div className="eg-arch-portrait">
                {data.partner2PhotoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.partner2PhotoUrl}
                    srcSet={buildSrcSet(data.partner2PhotoUrl)}
                    sizes="250px"
                    alt={data.partner2FullName}
                    loading="lazy"
                  />
                )}
              </div>
            </div>

            <div className="w-[45%] px-2.5 pb-4 text-center">
              <p
                className="eg-script text-[36px] leading-none"
                style={{ color: "#9e9180" }}
              >
                {p2Short}
              </p>
              <h3 className="eg-display mt-1 text-[15.5px] font-normal text-[#2D2D2D]">
                {data.partner2FullName}
              </h3>
              <p className="my-1 text-[13px] tracking-widest text-[#2D2D2D]">
                ------------
              </p>
              {data.partner2Parents && (
                <p className="text-[11.5px] leading-[1.55] text-[#6A5D4C]">
                  {data.partner2Parents}
                </p>
              )}
              <p className="my-1 text-[13px] tracking-widest text-[#2D2D2D]">
                ------------
              </p>
            </div>
          </motion.div>
        </section>

        {/* SECTION 3: SAVE THE DATE, QURAN VERSE & STACKED ARCH EVENT CARDS */}
        <section
          data-eg-section="events"
          className="eg-marble-bg py-12 px-5 text-center"
        >
          <motion.h2
            {...fadeProps}
            className="eg-script text-[48px] font-bold"
            style={{
              color: accentTaupe,
              filter: "drop-shadow(0 2px 8px rgba(146,133,115,0.45))",
            }}
          >
            Save The Date
          </motion.h2>

          {quranVerse && (
            <motion.div {...fadeProps} className="mt-4 mb-8 px-1">
              <p className="text-[14px] leading-[2] text-[#303333]" dir="rtl">
                {quranVerse.arabicText}
              </p>
              <p className="mt-2.5 text-[12.5px] leading-[1.7] text-[#303333]">
                {quranVerse.indonesianTranslation}
              </p>
              <p className="mt-2 text-[12px] font-bold text-[#303333]">
                - {quranVerse.surahName} &middot; Ayat {quranVerse.ayahNumber} -
              </p>
            </motion.div>
          )}

          {/* Top Arch Card: Resepsi Pernikahan */}
          <motion.div
            {...fadeProps}
            className="eg-event-card eg-event-top-arch eg-shadow"
          >
            <h3
              className="eg-script text-[36px]"
              style={{ color: accentTaupe }}
            >
              {data.receptionTitle || "Resepsi Pernikahan"}
            </h3>
            <p
              className="eg-display mt-2 text-[19px]"
              style={{ color: accentTaupe }}
            >
              {receptionParts.monthName}
            </p>

            <div className="my-3 flex items-center justify-center px-3">
              <div
                className="w-1/3 pr-3 text-right eg-display text-[18px] font-bold"
                style={{ color: accentTaupe }}
              >
                {receptionParts.dayName}
              </div>
              <div
                className="w-1/3 border-x px-2 text-center eg-display text-[46px] font-black leading-none"
                style={{ color: accentTaupe, borderColor: accentTaupe }}
              >
                {receptionParts.dayNum}
              </div>
              <div
                className="w-1/3 pl-3 text-left eg-display text-[18px] font-bold"
                style={{ color: accentTaupe }}
              >
                {receptionParts.year}
              </div>
            </div>

            {data.receptionTime && (
              <p
                className="eg-display mt-2 text-[16.5px]"
                style={{ color: accentTaupe }}
              >
                {data.receptionTime}
              </p>
            )}
            {(data.receptionVenue || data.receptionAddress) && (
              <p
                className="mx-auto mt-1.5 max-w-[86%] text-[13.5px] leading-snug"
                style={{ color: accentTaupe }}
              >
                {[data.receptionVenue, data.receptionAddress]
                  .filter(Boolean)
                  .join(" — ")}
              </p>
            )}

            {mapsHref && (
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 rounded-[5px] px-4 py-2 text-[12.5px] text-white shadow"
                style={{ backgroundColor: accentTaupe }}
              >
                <MapPin className="h-3.5 w-3.5" />
                Maps Lokasi Acara
              </a>
            )}
          </motion.div>

          {/* Taupe Couple Divider Bar */}
          <div
            className="py-1.5 px-3 shadow"
            style={{ backgroundColor: accentTaupe }}
          >
            <p className="eg-script text-[24px] font-bold text-black">
              {coupleShort}
            </p>
          </div>

          {/* Bottom Arch Card: Akad Pernikahan */}
          <motion.div
            {...fadeProps}
            className="eg-event-card eg-event-bottom-arch eg-shadow"
          >
            <h3
              className="eg-script text-[36px]"
              style={{ color: accentTaupe }}
            >
              {data.akadTitle || "Akad Pernikahan"}
            </h3>
            <p
              className="eg-display mt-2 text-[19px]"
              style={{ color: accentTaupe }}
            >
              {akadParts.monthName}
            </p>

            <div className="my-3 flex items-center justify-center px-3">
              <div
                className="w-1/3 pr-3 text-right eg-display text-[18px] font-bold"
                style={{ color: accentTaupe }}
              >
                {akadParts.dayName}
              </div>
              <div
                className="w-1/3 border-x px-2 text-center eg-display text-[46px] font-black leading-none"
                style={{ color: accentTaupe, borderColor: accentTaupe }}
              >
                {akadParts.dayNum}
              </div>
              <div
                className="w-1/3 pl-3 text-left eg-display text-[18px] font-bold"
                style={{ color: accentTaupe }}
              >
                {akadParts.year}
              </div>
            </div>

            {data.akadTime && (
              <p
                className="eg-display mt-2 text-[16.5px]"
                style={{ color: accentTaupe }}
              >
                {data.akadTime}
              </p>
            )}
            {(data.akadVenue || data.akadAddress) && (
              <p
                className="mx-auto mt-1.5 max-w-[86%] text-[13.5px] leading-snug"
                style={{ color: accentTaupe }}
              >
                {[data.akadVenue, data.akadAddress].filter(Boolean).join(" — ")}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {mapsHref && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[5px] px-4 py-2 text-[12.5px] text-white shadow"
                  style={{ backgroundColor: accentTaupe }}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Maps Lokasi Acara
                </a>
              )}
              {calendarHref && (
                <a
                  href={calendarHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[5px] border px-3.5 py-2 text-[12px] bg-white"
                  style={{ borderColor: accentTaupe, color: accentTaupe }}
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Simpan Kalender
                </a>
              )}
            </div>
          </motion.div>

          {/* Closing Hope Note & Map Target */}
          <motion.div {...fadeProps} data-eg-section="map" className="mt-7 px-2">
            <p className="text-[12.5px] leading-[1.65] text-[#303333]">
              {data.closingMessage ||
                "Besar harapan kami jika Bapak/Ibu/Sahabat/Sdr/i berkenan hadir pada acara ini. Atas perhatiannya Terima kasih."}
            </p>

            {mapsHref && (
              <div className="mt-5 rounded-xl bg-white/90 p-4 shadow border border-black/5">
                <p className="text-xs font-semibold text-[#303333]">
                  {data.akadVenue || data.receptionVenue || "Lokasi Pernikahan"}
                </p>
                <p className="mt-1 text-[11.5px] text-[#6A5D4C]">
                  {data.akadAddress || data.receptionAddress}
                </p>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-medium text-white"
                  style={{ backgroundColor: accentTaupe }}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Buka Navigasi Google Maps
                </a>
              </div>
            )}
          </motion.div>
        </section>

        {/* SECTION 4: OUR STORY & SUSUNAN ACARA TIMELINE */}
        {data.settings.showLoveStory && (
          <section
            style={{ backgroundColor: warmBeige }}
            className="py-12 px-5 text-center"
          >
            {storyItems.length > 0 && (
              <div>
                <h3 className="eg-display text-[22px] font-bold text-black">
                  Sebuah Kisah
                </h3>
                <h2 className="eg-script -mt-2 text-[46px] text-black">
                  Our Story
                </h2>

                <div className="mt-4 space-y-5">
                  {storyItems.map((st, idx) => {
                    const storyImg =
                      (idx === 0 ? data.story1PhotoUrl : idx === 1 ? data.story2PhotoUrl : null) ||
                      data.media[idx % Math.max(1, data.media.length)]?.url ||
                      data.coverImageUrl;

                    return (
                      <motion.div
                        key={`st-${idx}`}
                        {...fadeProps}
                        className="rounded-[7px] bg-white px-4 py-8 eg-shadow text-center"
                      >
                        {storyImg && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={storyImg}
                            srcSet={buildSrcSet(storyImg)}
                            sizes="280px"
                            alt={st.title}
                            loading="lazy"
                            className="mx-auto block w-[74%] aspect-[4/3] rounded-[10px] object-cover"
                          />
                        )}
                        <h4
                          className="eg-display mt-3.5 text-[19px] font-bold"
                          style={{ color: accentTaupe }}
                        >
                          {st.title}
                          {st.when ? ` (${st.when})` : ""}
                        </h4>
                        <p className="mt-2 px-1.5 text-[13.5px] leading-[1.65] text-[#202020]">
                          {st.body}
                        </p>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Vertical Susunan Acara Timeline */}
            <motion.div {...fadeProps} className="mt-14">
              <h2 className="eg-script text-[48px] text-black mb-6">
                Susunan Acara
              </h2>

              <div className="relative mx-auto w-full">
                {/* Start dot, vertical center line, end dot */}
                <span className="mx-auto block h-2.5 w-2.5 rounded-full bg-black" />
                <span className="pointer-events-none absolute top-0 bottom-0 left-1/2 -ml-[1.5px] w-[3px] bg-black" />

                <div className="py-5 space-y-8">
                  {/* 1. Persiapan */}
                  <div className="flex items-start justify-between">
                    <div className="w-[48%] pr-3 text-right">
                      <p className="text-[14px] font-bold text-black">
                        Persiapan &amp; Kedatangan Tamu
                      </p>
                      <hr className="my-2 ml-4 border-t border-dashed border-black" />
                      <p className="text-[11.5px] leading-snug text-black">
                        Pengantin dan keluarga bersiap menyambut kehadiran tamu
                      </p>
                    </div>
                    <div className="w-[48%] pl-3 pt-3 text-left">
                      <span className="text-[18px] text-black">08 WIB</span>
                    </div>
                  </div>

                  {/* 2. Akad Nikah with Wedding Rings SVG */}
                  <div className="flex items-start justify-between">
                    <div className="w-[48%] pr-3 pt-2 flex items-center justify-end gap-2 text-right">
                      <span className="text-[17px] text-black">
                        {data.akadTime?.split("-")[0]?.trim() || "09 WIB"}
                      </span>
                      <svg
                        viewBox="0 0 66.2 49.1"
                        className="h-10 w-10 shrink-0 fill-black"
                        aria-hidden="true"
                      >
                        <path d="M20,45.4c-4.7,0-8.9-1.9-12-5c-3.1-3.1-5-7.3-5-12c0-4.7,1.9-8.9,5-12c3.1-3.1,7.3-5,12-5c3.6,0,6.9,1.1,9.6,3 c0.7-0.8,1.4-1.5,2.2-2.1C28.4,9.9,24.4,8.5,20,8.5c-11,0-20,8.9-20,20c0,11,8.9,20,20,20c4,0,7.8-1.2,10.9-3.2 c-0.7-0.7-1.4-1.5-2.1-2.3C26.2,44.5,23.2,45.4,20,45.4z" />
                        <path d="M46.3,9.2c-11,0-20,8.9-20,20c0,11,8.9,20,20,20c11,0,20-8.9,20-20v0C66.2,18.1,57.3,9.2,46.3,9.2z M29.3,29.1 c0-4.2,1.6-8.1,4.1-11.1c2.2,2.9,3.6,6.5,3.6,10.4c0,4.2-1.6,8.1-4.1,11.1C30.6,36.6,29.3,33,29.3,29.1z M63.2,29.1 c0,4.7-1.9,8.9-5,12c-3.1,3.1-7.3,5-12,5c-4.4,0-8.4-1.7-11.4-4.4C38,38.2,40,33.5,40,28.4c0-4.7-1.6-9.1-4.4-12.5 c2.9-2.4,6.6-3.8,10.7-3.8c4.7,0,8.9,1.9,12,5C61.3,20.2,63.2,24.4,63.2,29.1h1.5H63.2z" />
                        <path d="M29.6,4.3c0.1,0.1,0.2,0.2,0.3,0.3l3.4,3.4l3.7-3.5l0.3-0.3c0.3-0.4,0.5-1,0.5-1.6c0-1.4-1.2-2.6-2.6-2.6c-0.7,0-1.3,0.3-1.8,0.7C32.9,0.3,32.3,0,31.6,0C30.1,0,29,1.2,29,2.6C29,3.2,29.2,3.8,29.6,4.3z" />
                      </svg>
                    </div>
                    <div className="w-[48%] pl-3 text-left">
                      <p className="text-[14px] font-bold text-black">
                        {data.akadTitle || "Akad Nikah"}
                      </p>
                      <hr className="my-2 mr-4 border-t border-dashed border-black" />
                      <p className="text-[11.5px] leading-snug text-black">
                        Pembukaan MC, Pembacaan Ayat Suci, Khutbah Nikah, Prosesi
                        Ijab Kabul &amp; Doa Restu
                      </p>
                    </div>
                  </div>

                  {/* 3. Resepsi Pernikahan with Goblet & Music Note SVG */}
                  <div className="flex items-start justify-between">
                    <div className="w-[48%] pr-3 text-right">
                      <p className="text-[14px] font-bold text-black">
                        {data.receptionTitle || "Resepsi Pernikahan"}
                      </p>
                      <hr className="my-2 ml-4 border-t border-dashed border-black" />
                      <p className="text-[11.5px] leading-snug text-black">
                        Sambutan keluarga kedua mempelai, ramah tamah, dan
                        hiburan musik
                      </p>
                    </div>
                    <div className="w-[48%] pl-3 pt-2 flex items-center gap-2 text-left">
                      <svg
                        viewBox="0 -960 960 960"
                        className="h-10 w-10 shrink-0 fill-black"
                        aria-hidden="true"
                      >
                        <path d="M184.692-180v-30.769h81.693v-234L84.615-720h395.078L297.154-444.769v234h82.462V-180H184.692Zm9.923-426.308h174.308l54.231-82.923h-282l53.461 82.923ZM613.552-180q-42.398 0-70.283-27.794-27.884-27.794-27.884-70.192 0-41.629 27.82-69.514 27.821-27.885 70.257-27.885 16.836 0 33.264 6.077 16.428 6.077 33.274 18.769V-720h155.385v61.308H710.769v380.615q0 42.436-27.794 70.257Q655.181-180 613.552-180Z" />
                      </svg>
                      <span className="text-[17px] text-black">
                        {data.receptionTime?.split("-")[0]?.trim() || "11 WIB"}
                      </span>
                    </div>
                  </div>
                </div>

                <span className="mx-auto block h-2.5 w-2.5 rounded-full bg-black" />
              </div>
            </motion.div>
          </section>
        )}

        {/* SECTION 5: TITIP HADIAH / DIGITAL ENVELOPE */}
        {data.settings.showDigitalGift && (
          <section data-eg-section="gift" className="bg-white py-14 px-5">
            <motion.div {...fadeProps}>
              <h2
                className="eg-script text-center text-[50px]"
                style={{ color: accentTaupe }}
              >
                Titip Hadiah
              </h2>
              <p className="mt-2 text-center text-[13.5px] leading-[1.65] text-[#303333]">
                Doa restu Bapak/Ibu sekalian merupakan karunia yang sangat
                berarti bagi kami. Dan jika memberi merupakan ungkapan tanda
                kasih, Bapak/Ibu dapat memberi kado secara cashless. Terima
                kasih.
              </p>

              <div className="mt-4 mb-5 text-center">
                <button
                  type="button"
                  onClick={() => setHideBankList((v) => !v)}
                  className="rounded-[5px] px-4 py-1.5 text-xs text-white shadow-xs cursor-pointer"
                  style={{ backgroundColor: accentTaupe }}
                >
                  {hideBankList
                    ? "Tampilkan Daftar Rekening"
                    : "Sembunyikan Daftar Rekening"}
                </button>
              </div>

              {!hideBankList && (
                <div className="mt-4">
                  {(data.bankAccountNo || data.bankName) && (
                    <div className="eg-rek-card">
                      <div className="flex items-center justify-end">
                        <span className="rounded-md bg-[#1a4c8b]/10 px-2.5 py-0.5 font-sans text-xs font-extrabold tracking-wider text-[#1a4c8b] uppercase">
                          {data.bankName || "TRANSFER BANK"}
                        </span>
                      </div>
                      <div className="mt-1 text-left">
                        <BankChipSvg />
                        <p className="font-sans text-[18px] font-extrabold tracking-[1.4px] text-[#54595F]">
                          {data.bankAccountNo || "-"}
                        </p>
                        <p className="mt-0.5 font-sans text-[14px] font-bold text-[#54595F]">
                          a.n. {data.bankAccountName || coupleShort}
                        </p>
                      </div>
                      {data.bankAccountNo && (
                        <div className="mt-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await copyText(data.bankAccountNo!);
                              if (ok) {
                                setCopiedRek(true);
                                notify(
                                  `Nomor rekening ${data.bankAccountNo} berhasil disalin!`
                                );
                                window.setTimeout(
                                  () => setCopiedRek(false),
                                  2000
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 font-sans text-xs font-semibold text-white cursor-pointer"
                            style={{
                              backgroundColor: copiedRek
                                ? accentTaupe
                                : "#A2A5A7",
                            }}
                          >
                            {copiedRek ? (
                              <>
                                <Check className="h-3.5 w-3.5" /> Tersalin
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {data.qrisImageUrl && (
                    <div className="eg-rek-card text-center">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#54595F] mb-2">
                        QRIS Amplop Digital
                      </p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={data.qrisImageUrl}
                        alt="QRIS"
                        loading="lazy"
                        className="mx-auto h-44 w-44 rounded-lg border border-black/10 bg-white object-contain p-2"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Physical Gift Box */}
              <div className="mx-2 mt-5 rounded-md border border-[#f0ece6] bg-white p-4 text-center shadow-md">
                <Gift
                  className="mx-auto h-9 w-9 mb-1.5"
                  style={{ color: accentTaupe }}
                />
                <p className="text-[11.5px] text-black">
                  Klik tombol di bawah untuk informasi pengiriman kado fisik:
                </p>
                <button
                  type="button"
                  onClick={() => setGiftModalOpen(true)}
                  className="mt-2 inline-flex items-center gap-2 rounded bg-[#94deff] px-4 py-1.5 text-[13px] font-medium text-black cursor-pointer"
                >
                  <Gift className="h-3.5 w-3.5" />
                  Pilih Kado Fisik
                </button>
              </div>
            </motion.div>
          </section>
        )}

        {/* SECTION 6: KEHADIRAN (RSVP) & UCAPAN FEED */}
        {(data.settings.showRsvp || data.settings.showGuestbook) && (
          <section
            data-eg-section="rsvp"
            className="eg-marble-bg py-14 px-5"
          >
            <h2
              className="eg-script text-center text-[50px]"
              style={{ color: accentTaupe }}
            >
              Kehadiran
            </h2>

            {data.settings.showRsvp && (
              <form
                onSubmit={rsvp.submit}
                className="mx-auto mt-4 mb-8 space-y-3.5"
              >
                <div>
                  <label className="block text-[12.5px] font-medium text-[#2c2c2c] mb-1">
                    Nama
                  </label>
                  <input
                    required
                    maxLength={60}
                    value={rsvp.guestName}
                    onChange={(e) => rsvp.setGuestName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="w-full h-11 rounded bg-white px-3 text-[13.5px] text-[#1f1f1f] border border-black/15 outline-none focus:border-[#928573]"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#2c2c2c] mb-1">
                    Ucapan
                  </label>
                  <textarea
                    rows={3}
                    value={rsvp.message}
                    onChange={(e) => rsvp.setMessage(e.target.value)}
                    placeholder="Tuliskan doa & ucapan terbaik untuk kedua mempelai..."
                    className="w-full rounded bg-white p-3 text-[13.5px] text-[#1f1f1f] border border-black/15 outline-none focus:border-[#928573]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#2c2c2c] mb-1">
                      Kehadiran
                    </label>
                    <select
                      value={rsvp.status}
                      onChange={(e) =>
                        rsvp.setStatus(e.target.value as RsvpStatus)
                      }
                      className="w-full h-11 rounded bg-white px-2.5 text-[13px] text-[#1f1f1f] border border-black/15"
                    >
                      <option value="ATTENDING">Hadir</option>
                      <option value="NOT_ATTENDING">Tidak Hadir</option>
                      <option value="MAYBE">Masih Ragu</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#2c2c2c] mb-1">
                      Jumlah Tamu
                    </label>
                    <select
                      value={rsvp.count}
                      onChange={(e) => rsvp.setCount(Number(e.target.value))}
                      disabled={rsvp.status === "NOT_ATTENDING"}
                      className="w-full h-11 rounded bg-white px-2.5 text-[13px] text-[#1f1f1f] border border-black/15 disabled:opacity-50"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} Orang
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {rsvp.error && (
                  <p className="text-xs text-red-600">{rsvp.error}</p>
                )}

                <button
                  type="submit"
                  disabled={rsvp.submitting}
                  className="rounded-[6px] px-7 py-2.5 text-[14px] text-white shadow cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: accentTaupe }}
                >
                  {rsvp.submitting ? "Mengirim..." : "Kirim"}
                </button>
              </form>
            )}

            {/* Wishes Scrollable Feed Box */}
            {data.settings.showGuestbook && (
              <div className="max-h-[390px] overflow-y-auto rounded bg-white p-4 shadow-lg text-left">
                <div className="text-[12px] text-black leading-relaxed">
                  <span>
                    🔵 &nbsp;<strong>{rsvp.wishes.length}</strong> Total Ucapan
                  </span>
                  <br />
                  <span>
                    🟢 &nbsp;<strong>{attendingWishesCount}</strong> Menyatakan
                    Hadir
                  </span>
                </div>
                <hr className="my-2.5 border-t border-[#e5e5e5]" />

                <div className="space-y-2.5">
                  {rsvp.wishes.map((w) => (
                    <div
                      key={w.id}
                      className="border-b border-[#f1f1f1] pb-2.5 last:border-none"
                    >
                      <p className="text-[13.5px] font-bold text-[#2c2c2c]">
                        {w.guestName}{" "}
                        <span
                          className={`ml-1 text-[11px] font-semibold ${
                            w.status === "ATTENDING"
                              ? "text-emerald-700"
                              : w.status === "NOT_ATTENDING"
                                ? "text-rose-700"
                                : "text-amber-700"
                          }`}
                        >
                          &bull;{" "}
                          {w.status === "ATTENDING"
                            ? "Hadir"
                            : w.status === "NOT_ATTENDING"
                              ? "Tidak Hadir"
                              : "Ragu"}
                        </span>
                      </p>
                      {w.message && (
                        <p className="mt-1 text-[12px] leading-relaxed text-[#2c2c2c]">
                          {w.message}
                        </p>
                      )}
                    </div>
                  ))}

                  {rsvp.wishes.length === 0 && (
                    <p className="py-4 text-center text-xs text-[#6A5D4C]">
                      Jadilah yang pertama menuliskan doa &amp; ucapan untuk
                      kedua mempelai.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* SECTION 7: OUR GALLERY & YOUTUBE / LIVE STREAM */}
        {data.settings.showGallery && data.media.length > 0 && (
          <section
            data-eg-section="gallery"
            style={{ backgroundColor: "#B3A99C" }}
            className="pt-11 pb-7"
          >
            <h2 className="eg-script text-center text-[50px] text-[#303333] mb-5">
              Our Gallery
            </h2>

            {youtubeEmbed ? (
              <div className="mb-2 w-full">
                <iframe
                  src={youtubeEmbed}
                  title={studioConfig.liveStreamTitle || "Wedding Video"}
                  className="h-[245px] w-full border-0 block"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              isSafeExternalHttpUrl(studioConfig.liveStreamUrl) && (
                <div className="mx-4 mb-4 rounded-lg bg-white/90 p-3.5 text-center">
                  <p className="text-xs font-bold text-[#303333]">
                    {studioConfig.liveStreamTitle ||
                      "Siaran Langsung Pernikahan"}
                  </p>
                  <a
                    href={studioConfig.liveStreamUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block rounded px-4 py-1.5 text-xs text-white"
                    style={{ backgroundColor: accentTaupe }}
                  >
                    Tonton Live Stream
                  </a>
                </div>
              )
            )}

            {/* 2-2-3 Justified Photo Grid */}
            <div className="eg-gallery-grid">
              {data.media.map((item, idx) => {
                const mod = idx % 7;
                const sizeStyle: React.CSSProperties =
                  mod === 0 || mod === 2
                    ? { width: "calc(39.5% - 2.5px)", height: 245 }
                    : mod === 1 || mod === 3
                      ? { width: "calc(60.5% - 2.5px)", height: 245 }
                      : mod === 4
                        ? { width: "calc(37% - 3.4px)", height: 156 }
                        : mod === 5
                          ? { width: "calc(25% - 3.4px)", height: 156 }
                          : { width: "calc(38% - 3.4px)", height: 156 };

                return (
                  <button
                    key={item.id}
                    type="button"
                    style={sizeStyle}
                    onClick={() => {
                      setAutoScroll(false);
                      setLightboxIdx(idx);
                    }}
                    className="eg-gal-item"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      srcSet={buildSrcSet(item.url)}
                      sizes="260px"
                      alt={item.caption || `Galeri ${idx + 1}`}
                      loading="lazy"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* SECTION 8: CLOSING / TERIMAKASIH */}
        <section className="relative flex h-[390px] flex-col items-center justify-end overflow-hidden bg-[#B3A99C] pb-16 text-center">
          {data.coverImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.coverImageUrl}
              srcSet={buildSrcSet(data.coverImageUrl)}
              sizes="440px"
              alt={coupleShort}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(0deg, rgba(0,0,0,0.55), rgba(0,0,0,0.38))",
            }}
          />
          <div className="relative z-10 px-5 text-white">
            <h2 className="eg-script text-[46px] text-white">{coupleShort}</h2>
            <p className="mt-1 text-[13px] text-white/95">Terimakasih</p>
          </div>
        </section>

        {/* SECTION 9: FOOTER */}
        <footer className="bg-[#f5f3ee] pt-10 pb-24 px-5 text-center">
          <p className="text-xs text-[#6A5D4C]">
            The Wedding of {data.partner1FullName} &amp; {data.partner2FullName}
          </p>
        </footer>
      </div>

      {/* =================================================================
          FLOATING 7-ICON BOTTOM PILL NAVBAR
          ================================================================= */}
      {opened && (
        <nav
          className="eg-fix-menu"
          style={{ backgroundColor: accentTaupe }}
          aria-label="Navigasi Undangan"
        >
          {showScrollBubble && autoScroll && (
            <div className="eg-scroll-bubble">Auto Scroll Active</div>
          )}

          <button
            type="button"
            onClick={() => scrollToSection("hero")}
            className="eg-nav-btn"
            title="Beranda"
          >
            <Home className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("rsvp")}
            className="eg-nav-btn"
            title="Kehadiran & Ucapan"
          >
            <Users className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("gallery")}
            className="eg-nav-btn"
            title="Galeri"
          >
            <ImageIcon className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("events")}
            className="eg-nav-btn"
            title="Acara & Lokasi"
          >
            <MapPin className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoScroll(false);
              setQrModalOpen(true);
            }}
            className="eg-nav-btn"
            title="QR Code Check-In Tamu"
          >
            <QrCode className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !autoScroll;
              setAutoScroll(next);
              if (next) {
                triggerScrollBubble();
                notify("Auto Scroll aktif");
              } else {
                setShowScrollBubble(false);
                notify("Auto Scroll dimatikan");
              }
            }}
            className={`eg-nav-btn ${autoScroll ? "eg-active-blue" : ""}`}
            title="Auto Scroll"
          >
            <ArrowDown className="h-[18px] w-[18px]" />
          </button>

          {effectiveMusicEnabled && (
            <button
              type="button"
              onClick={() => {
                const next = !musicStarted;
                setMusicStarted(next);
                notify(next ? "Musik diputar" : "Musik dimatikan");
              }}
              className={`eg-nav-btn ${musicStarted ? "eg-active-blue" : ""}`}
              title="Musik Latar"
            >
              {musicStarted ? (
                <Music2 className="h-[18px] w-[18px]" />
              ) : (
                <VolumeX className="h-[18px] w-[18px]" />
              )}
            </button>
          )}
        </nav>
      )}

      {/* Gallery Lightbox */}
      <FolioLightbox
        items={data.media}
        index={lightboxIdx}
        onChange={(next) => setLightboxIdx(next)}
        onClose={() => setLightboxIdx(null)}
        contained={contained}
        headingFont={displayFontCss}
        reduced={reduced}
      />

      {/* QR Code Check-in Modal */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="relative w-full max-w-[340px] rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              className="absolute right-3.5 top-3.5 rounded-lg p-1 text-stone-500 hover:bg-stone-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="eg-display text-lg font-bold text-[#303333]">
              QR Code Check-In Tamu
            </h3>
            <p className="mt-1 text-xs text-[#6A5D4C]">
              Tunjukkan kode ini kepada penerima tamu di lokasi acara.
            </p>
            <div
              className="mx-auto my-4 flex h-44 w-44 items-center justify-center rounded-xl border-2 border-dashed p-3"
              style={{ borderColor: accentTaupe }}
            >
              {personalizedGuest?.qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={personalizedGuest.qrDataUrl}
                  alt="QR Check-In"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="text-center">
                  <QrCode
                    className="mx-auto h-20 w-20"
                    style={{ color: accentTaupe }}
                  />
                  <span className="mt-1.5 block font-mono text-[10px] text-[#6A5D4C]">
                    {personalizedGuest?.token || "GUEST-PASS"}
                  </span>
                </div>
              )}
            </div>
            <p className="text-sm font-bold text-[#303333]">
              {guestDisplayName}
            </p>
          </div>
        </div>
      )}

      {/* Physical Gift Shipping Modal */}
      {giftModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setGiftModalOpen(false)}
        >
          <div
            className="relative w-full max-w-[350px] rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setGiftModalOpen(false)}
              className="absolute right-3.5 top-3.5 rounded-lg p-1 text-stone-500 hover:bg-stone-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <Gift
              className="mx-auto h-9 w-9 mb-2"
              style={{ color: accentTaupe }}
            />
            <h3 className="eg-display text-lg font-bold text-[#303333]">
              Pengiriman Kado Fisik
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#555555]">
              Bagi Bapak/Ibu/Sahabat yang ingin mengirimkan tanda kasih berupa
              kado fisik, dapat dikirimkan ke alamat berikut:
            </p>
            <div className="mt-3 rounded-xl bg-[#FAF8F5] p-3.5 text-xs font-medium text-[#303333] border border-[#E8DFD3]">
              {studioConfig.experience3d?.giftShippingAddress ||
                data.receptionAddress ||
                data.akadAddress ||
                "Kediaman Mempelai"}
            </div>
            <button
              type="button"
              onClick={async () => {
                const addr =
                  studioConfig.experience3d?.giftShippingAddress ||
                  data.receptionAddress ||
                  data.akadAddress ||
                  "";
                if (addr && (await copyText(addr))) {
                  notify("Alamat pengiriman kado berhasil disalin!");
                }
                setGiftModalOpen(false);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: accentTaupe }}
            >
              <Copy className="h-3.5 w-3.5" />
              Salin Alamat Pengiriman
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
