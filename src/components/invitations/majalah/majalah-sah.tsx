"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { resolveEffectiveMotionProfile } from "@/lib/invitations/motion-engine";
import { getQuranVerseById, getQuranVerseByUrl } from "@/lib/invitations/music-library";
import { buildGoogleCalendarUrl, buildMapsUrl, formatDateLongId } from "@/lib/invitations/event-calendar";
import { buildSrcSet } from "@/lib/media/image-variants";
import type {
  InvitationRenderData,
  PersonalizedGuestInfo,
  StudioCustomization,
  StudioSectionKey,
  TemplateDefinition,
} from "@/lib/invitations/types";
import {
  DEFAULT_SECTION_ORDER,
  getContrastRatio,
  isSafeExternalHttpUrl,
  resolveFontFamilyCss,
  suggestReadableTextColor,
} from "@/lib/invitations/types";
import { SmoothScroll, smoothScrollTo, useSmoothScrollLock } from "@/components/motion/smooth-scroll";
import { InvitationMusicPlayer } from "../invitation-music-player";
import { FolioLightbox } from "../editorial/folio-lightbox";
import { copyText, useCountdown, useRsvp, type InvitationMode, type RsvpStatus } from "../shared/use-invitation-core";
import { callName, longestWord, parseStory, useBodyLock, useNotice, useStageMetrics } from "../shared/use-bespoke-shell";
import "./majalah-sah.css";

export interface MajalahSahProps {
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

const SPOT = "#D4004F";
/** Palette and fonts this template shipped with before the redesign; saved invitations still carry them. */
const LEGACY = { primary: "#1a1918", heading: "Playfair Display", body: "DM Sans" };

const len = (...t: string[]) => longestWord("--mz-len", ...t);

function Photo({ src, alt, sizes = "100vw", eager }: { src: string; alt: string; sizes?: string; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} srcSet={buildSrcSet(src)} sizes={sizes} alt={alt} loading={eager ? "eager" : "lazy"} draggable={false} />;
}

/** Barcode whose bars come from the wedding date, so every couple gets its own. */
function Barcode({ seed, className }: { seed: string; className?: string }) {
  const digits = (seed.replace(/\D/g, "") + "31415926").slice(0, 14);
  let x = 0;
  const bars = [...digits].flatMap((d, i) => {
    const n = Number(d);
    return [1 + (n % 3), 1 + ((n + i) % 4), 1 + ((n * 7 + i) % 3)].map((w, k) => {
      const bar = { x, w };
      x += w + 1 + ((n + k) % 2);
      return bar;
    });
  });
  return (
    <svg viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" className={className} aria-hidden="true">
      {bars.map((b, i) => (
        <rect key={i} x={b.x} width={b.w} height="40" fill="currentColor" />
      ))}
    </svg>
  );
}

type Scroller = RefObject<HTMLDivElement | null> | undefined;

/** The theme's one scroll mechanic: big type slides behind the photo that lies on top of it. */
function useSlide(target: RefObject<HTMLElement | null>, container: Scroller, range: [string, string], reduced: boolean) {
  const { scrollYProgress } = useScroll({
    target: target as RefObject<HTMLElement>,
    ...(container ? { container: container as RefObject<HTMLElement> } : {}),
    offset: ["start end", "end start"],
  });
  return useTransform(scrollYProgress, [0, 1], reduced ? ["0%", "0%"] : range);
}

function OpeningSpread({
  names,
  photo,
  headline,
  date,
  container,
  reduced,
}: {
  names: [string, string];
  photo: string | null;
  headline: string;
  date: string;
  container: Scroller;
  reduced: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref as RefObject<HTMLElement>,
    ...(container ? { container: container as RefObject<HTMLElement> } : {}),
    offset: ["start start", "end start"],
  });
  const left = useTransform(scrollYProgress, [0, 1], reduced ? ["0%", "0%"] : ["0%", "-58%"]);
  const right = useTransform(scrollYProgress, [0, 1], reduced ? ["0%", "0%"] : ["0%", "58%"]);
  return (
    <section ref={ref} data-mz="hero" className="mz-hero" style={len(...names)}>
      <h1 className="sr-only">{names[0]} dan {names[1]}</h1>
      <div className="mz-names mz-serif">
        <motion.span className="one" aria-hidden="true" style={{ x: left }}>{names[0]}</motion.span>
        <div className="mz-hero-row" style={{ fontFamily: "var(--mz-body)", letterSpacing: 0 }}>
          <div className="mz-hero-side">
            <p>{headline}</p>
            {date && <p className="mt-3 font-bold" suppressHydrationWarning>{date}</p>}
          </div>
          <figure>{photo ? <Photo src={photo} alt={`Foto ${names[0]} dan ${names[1]}`} sizes="65vw" eager /> : <div className="mz-spot h-full" />}</figure>
        </div>
        <motion.span className="two" aria-hidden="true" style={{ x: right }}>{names[1]}</motion.span>
      </div>
    </section>
  );
}

function Portrait({
  name,
  full,
  parents,
  photo,
  flip,
  container,
  reduced,
  children,
}: {
  name: string;
  full: string;
  parents: string | null | undefined;
  photo: string | null | undefined;
  flip?: boolean;
  container: Scroller;
  reduced: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const x = useSlide(ref, container, flip ? ["-62%", "2%"] : ["6%", "-58%"], reduced);
  return (
    <article ref={ref} className={`mz-spread ${flip ? "r mz-ink" : ""}`}>
      <motion.div className="mz-run" style={{ x }} aria-hidden="true">
        {name} {name} {name}
      </motion.div>
      <figure>{photo ? <Photo src={photo} alt={`Foto ${full}`} sizes="(min-width: 760px) 40vw, 78vw" /> : <div className="mz-blank">{name.charAt(0)}</div>}</figure>
      <div className="cap">
        <h2 className="mz-fit" style={{ ...len(full), "--mz-size": "3.4rem" } as CSSProperties}>{full}</h2>
        {parents && <p className="mt-4 max-w-[30ch] text-[18px]">{parents}</p>}
      </div>
      {children}
    </article>
  );
}

const LOOKS = ["full", "", "", "wide", "slim", "", ""] as const;

const PAGE: Partial<Record<StudioSectionKey, number>> = {
  hero: 3, greeting: 5, couple: 8, loveStory: 14, countdown: 22, events: 24, gallery: 28, rsvp: 40, guestbook: 44, gift: 50, liveStream: 52, closing: 56,
};

export function MajalahSah({
  template,
  data,
  studioConfig,
  mode,
  personalizedGuest,
  onlyRsvp = false,
  contained = false,
  openingResetKey = 0,
  motionReplayKey = 0,
}: MajalahSahProps) {
  const osReduced = useReducedMotion();
  const reduced = useMemo(
    () => resolveEffectiveMotionProfile(template, studioConfig, Boolean(osReduced)).reduced,
    [template, studioConfig, osReduced]
  );

  const saved = data.settings;
  const custom = saved.primaryColor && saved.primaryColor.toLowerCase() !== LEGACY.primary ? saved.primaryColor : SPOT;
  const spot = getContrastRatio(custom, "#FFFFFF") >= 4.5 ? custom : SPOT;
  const button = studioConfig.buttonColor || template.palette.buttonBg;
  const heading = saved.fontHeading && saved.fontHeading !== LEGACY.heading ? saved.fontHeading : template.typography.headingFont;
  const bodyFont = saved.fontBody && saved.fontBody !== LEGACY.body ? saved.fontBody : template.typography.bodyFont;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const container: Scroller = contained ? scrollerRef : undefined;
  const { stage, topOffset } = useStageMetrics(rootRef, contained, mode);

  const vars = {
    "--mz-spot": spot,
    "--mz-on-spot": suggestReadableTextColor(spot),
    "--mz-btn": button,
    "--mz-btn-text": suggestReadableTextColor(button),
    "--mz-display": resolveFontFamilyCss(heading, "heading"),
    "--mz-body": resolveFontFamilyCss(bodyFont, "body"),
    "--mz-stage": stage,
    "--mz-top": `${topOffset}px`,
  } as CSSProperties;

  // Cover: closed -> turning (the page swings over its spine) -> open
  const [phase, setPhase] = useState<"closed" | "turning" | "open">(onlyRsvp ? "open" : "closed");
  const [musicStarted, setMusicStarted] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [notice, notify] = useNotice();
  const opened = phase === "open";

  useEffect(() => {
    if (openingResetKey > 0) {
      setPhase(onlyRsvp ? "open" : "closed");
      setMusicStarted(false);
      setIndexOpen(false);
      scrollerRef.current?.scrollTo({ top: 0 });
    }
  }, [openingResetKey, onlyRsvp]);

  useEffect(() => {
    if (phase !== "turning") return;
    const id = window.setTimeout(() => setPhase("open"), reduced ? 60 : 1500);
    return () => window.clearTimeout(id);
  }, [phase, reduced]);

  useSmoothScrollLock(!opened || lightboxIdx !== null || indexOpen);
  useBodyLock(!contained && (!opened || indexOpen));

  useEffect(() => {
    if (!indexOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIndexOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [indexOpen]);

  const rsvp = useRsvp(data, mode, personalizedGuest, notify);
  const targetIso = data.akadDate || data.receptionDate;
  const left = useCountdown(targetIso);
  const names: [string, string] = [callName(data.partner1FullName), callName(data.partner2FullName)];
  const both = `${names[0]} & ${names[1]}`;
  const story = useMemo(() => parseStory(data.loveStory, (i) => `Bagian ${i + 1}`), [data.loveStory]);
  const musicOn = saved.enableMusic && studioConfig.musicMode !== "none";
  const verse = useMemo(() => {
    if (studioConfig.musicMode === "quran") return getQuranVerseById(studioConfig.quranVerseId) ?? getQuranVerseByUrl(data.musicUrl);
    return /assalam/i.test(studioConfig.greetingTitle) ? getQuranVerseById("ar-rum-21") : undefined;
  }, [studioConfig.musicMode, studioConfig.quranVerseId, studioConfig.greetingTitle, data.musicUrl]);

  const part = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", o).format(new Date(iso));
  const edition = targetIso ? part(targetIso, { month: "long", year: "numeric" }) : "";
  const coverPhoto = data.coverImageUrl || data.partner2PhotoUrl || data.partner1PhotoUrl || data.media[0]?.url || null;

  /** Earlier editions that land on the desk before this one. */
  const editions = useMemo(() => {
    const pool = [data.media[0]?.url, data.partner1PhotoUrl, data.media[1]?.url, data.partner2PhotoUrl].filter((u): u is string => Boolean(u) && u !== coverPhoto);
    const inks: Array<[string, string]> = [["#1F3BD8", "#fff"], ["#FFD21F", "#111"], ["#00664A", "#fff"]];
    return [...new Set(pool)].slice(0, 3).map((photo, i) => ({ photo, ink: inks[i]![0], on: inks[i]![1] }));
  }, [data.media, data.partner1PhotoUrl, data.partner2PhotoUrl, coverPhoto]);

  const events = [
    { k: "akad", title: data.akadTitle || "Akad Nikah", iso: data.akadDate, time: data.akadTime, venue: data.akadVenue, address: data.akadAddress },
    { k: "resepsi", title: data.receptionTitle || "Resepsi Pernikahan", iso: data.receptionDate, time: data.receptionTime, venue: data.receptionVenue, address: data.receptionAddress },
  ].filter((e) => e.iso || e.venue);
  const has: Partial<Record<StudioSectionKey, boolean>> = {
    loveStory: saved.showLoveStory && story.length > 0,
    countdown: saved.showCountdown && Boolean(targetIso),
    events: events.length > 0,
    gallery: saved.showGallery && data.media.length > 0,
    rsvp: saved.showRsvp,
    guestbook: saved.showGuestbook,
    gift: saved.showDigitalGift && Boolean(data.bankAccountNo || data.qrisImageUrl),
    liveStream: Boolean(studioConfig.liveStreamUrl && isSafeExternalHttpUrl(studioConfig.liveStreamUrl)),
  };
  const order = (studioConfig.sectionOrder.length > 0 ? studioConfig.sectionOrder : DEFAULT_SECTION_ORDER).filter((k) => has[k] !== false);

  const openMagazine = () => {
    if (phase !== "closed") return;
    setPhase("turning");
    if (musicOn && studioConfig.musicAutoplayAfterOpen !== false) setMusicStarted(true);
  };

  const goTo = (key: string) => {
    setIndexOpen(false);
    // Wait for the scroll lock to lift before moving.
    window.setTimeout(() => {
      const el = rootRef.current?.querySelector<HTMLElement>(`[data-mz="${key}"]`);
      if (!el) return;
      if (!contained && smoothScrollTo(el)) return;
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }, 60);
  };

  const folio = (key: StudioSectionKey, extra = 0) => {
    const n = (PAGE[key] ?? 3) + extra;
    return (
      <p className="mz-folio" data-side={n % 2 ? "r" : "l"} suppressHydrationWarning>
        <b>{n}</b>SAH{edition && `, ${edition}`}
      </p>
    );
  };

  const renderSection = (key: StudioSectionKey): ReactNode => {
    if (onlyRsvp && key !== "rsvp" && key !== "guestbook") return null;
    switch (key) {
      case "hero":
        return (
          <OpeningSpread key={key} names={names} photo={coverPhoto} headline={data.headline || "Pernikahan"} date={formatDateLongId(targetIso)} container={container} reduced={reduced} />
        );

      case "greeting":
        return (
          <section key={key} data-mz={key} className="mz-page">
            <div className="mz-in mz-two">
              <h2 className="text-[2.5rem] leading-[1.05]">{studioConfig.greetingTitle}</h2>
              <div className="mt-6 max-w-[36em] text-[19px]">
                {verse && (
                  <blockquote className="mb-8">
                    <p dir="rtl" lang="ar" className="text-[1.6rem] leading-[2.1]">{verse.arabicText}</p>
                    <p className="mt-4">{verse.indonesianTranslation}</p>
                    <footer className="mt-2 font-bold">{verse.surahName}</footer>
                  </blockquote>
                )}
                <p className="mz-letter">{studioConfig.greetingBody}</p>
                <p className="mz-serif mt-6 text-[1.9rem] italic">{both}</p>
              </div>
            </div>
            {folio(key)}
          </section>
        );

      case "couple":
        return (
          <section key={key} data-mz={key}>
            <Portrait name={names[0]} full={data.partner1FullName} parents={data.partner1Parents} photo={data.partner1PhotoUrl} container={container} reduced={reduced}>
              {folio(key)}
            </Portrait>
            <Portrait flip name={names[1]} full={data.partner2FullName} parents={data.partner2Parents} photo={data.partner2PhotoUrl} container={container} reduced={reduced}>
              {folio(key, 1)}
            </Portrait>
          </section>
        );

      case "loveStory":
        return (
          <section key={key} data-mz={key} className="mz-page">
            <div className="mz-in">
              <h2 className="mz-title mz-fit" style={{ ...len(...names, "Cerita"), "--mz-size": "min(17cqw, 7.5rem)" } as CSSProperties}>
                Cerita sampul: {names[0]} dan {names[1]}
              </h2>
              {story.map((s, i) => {
                const pic = saved.showGallery ? data.media[i + 1] ?? (i === 0 ? data.media[0] : undefined) : undefined;
                return (
                  <article key={i} className={`mz-part ${pic ? "" : "bare"}`}>
                    {pic && <figure><Photo src={pic.url} alt={pic.caption || ""} sizes="(min-width: 760px) 50vw, 86vw" /></figure>}
                    <div className="copy">
                      <h3 className="mz-over"><span>{s.title}</span></h3>
                      <div className="txt">
                        {s.when && <p className="mz-when">{s.when}</p>}
                        <p className={i === 0 ? "mz-drop mt-1" : "mt-1"}>{s.body}</p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {folio(key)}
          </section>
        );

      case "countdown":
        return (
          <section key={key} data-mz={key} className="mz-page mz-spot overflow-hidden">
            <div className="mz-in">
              {left.done ? (
                <h2 className="mz-title">Edisi ini sudah terbit</h2>
              ) : (
                <div role="timer" aria-label={`${left.days} hari lagi`}>
                  <p className="text-[24px] font-bold leading-tight">Terbit dalam</p>
                  <p className="mz-days" style={{ "--mz-len": Math.max(2, String(left.days).length) } as CSSProperties}>{left.days}</p>
                  <p className="mt-6 text-[24px] font-bold leading-tight">
                    hari, {left.hours} jam, {left.mins} menit, <span className="tabular-nums">{left.secs}</span> detik
                  </p>
                </div>
              )}
            </div>
            {folio(key)}
          </section>
        );

      case "events":
        return (
          <section key={key} data-mz={key} className="mz-page">
            <div className="mz-in">
              <h2 className="mz-title mb-8">Susunan acara</h2>
              <ol className="mz-toc">
                {events.map((ev) => {
                  const maps = buildMapsUrl(data.googleMapsUrl, ev.venue, ev.address);
                  const cal = buildGoogleCalendarUrl({ title: `${ev.title} ${both}`, dateIso: ev.iso, timeText: ev.time, venue: ev.venue, address: ev.address });
                  const start = ev.time?.match(/\d{1,2}[.:]\d{2}/)?.[0]?.replace(":", ".");
                  return (
                    <li key={ev.k}>
                      <div>{start && <p className="mz-hour">{start}</p>}</div>
                      <div>
                        <h3 className="text-[2.3rem]">{ev.title}</h3>
                        {ev.iso && <p className="mt-3 text-[19px] font-bold" suppressHydrationWarning>{formatDateLongId(ev.iso)}</p>}
                        {ev.time && <p className="text-[19px]">{ev.time}</p>}
                      </div>
                      <div className="mt-2">
                        {ev.venue && <p className="text-[19px] font-bold">{ev.venue}</p>}
                        {ev.address && <p>{ev.address}</p>}
                        <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-2">
                          {maps && <a className="mz-btn" href={maps} target="_blank" rel="noopener noreferrer">Buka peta</a>}
                          {cal && <a className="mz-link" href={cal} target="_blank" rel="noopener noreferrer">Simpan tanggal</a>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
            {folio(key)}
          </section>
        );

      case "gallery":
        return (
          <section key={key} data-mz={key} className="mz-page">
            <div className="mz-in">
              <h2 className="mz-title mb-8">Lookbook</h2>
              <ul className="mz-looks">
                {data.media.map((m, i) => {
                  // A photo that would sit alone on its row takes the whole row.
                  const slot = i % LOOKS.length;
                  const alone = i === data.media.length - 1 && (slot === 1 || slot === 3 || slot === 5);
                  return (
                    <li key={m.id} className={alone ? "full" : LOOKS[slot]}>
                      <button type="button" onClick={() => setLightboxIdx(i)} aria-label={m.caption ? `Buka foto: ${m.caption}` : `Buka foto ${i + 1}`}>
                        <Photo src={m.url} alt={m.caption || `Foto ${i + 1}`} sizes={LOOKS[slot] === "full" ? "100vw" : "60vw"} />
                      </button>
                      <p><b>{i + 1}</b>{m.caption && ` ${m.caption}`}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
            {folio(key)}
          </section>
        );

      case "rsvp":
        return (
          <section key={key} data-mz={key} className="mz-page overflow-hidden" style={{ background: "#DDDDD9" }}>
            <motion.div
              className="mz-insert mx-auto max-w-[620px]"
              initial={false}
              whileInView={reduced ? undefined : { x: ["70%", "0%"], rotate: [9, -1.2] }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.85, ease: [0.16, 0.8, 0.3, 1] }}
            >
              <div className="mz-insert-top">
                <h2 className="text-[2.6rem]">Kartu balasan</h2>
                <div className="mz-stamp" aria-hidden="true">Tanpa perangko</div>
              </div>
              {mode !== "live" && <p className="mt-3">Ini halaman contoh. Kartu yang dikirim di sini tidak disimpan.</p>}
              {rsvp.submitted ? (
                <div className="mt-8" role="status">
                  <h3 className="text-[2rem]">Kartu Anda sudah sampai</h3>
                  <p className="mt-2">Terima kasih atas kabar dan doanya.</p>
                  <button type="button" className="mz-link mt-3" onClick={() => rsvp.setSubmitted(false)}>Kirim kartu lain</button>
                </div>
              ) : (
                <form onSubmit={rsvp.submit}>
                  <label className="mz-field"><span>Nama</span><input type="text" required autoComplete="name" value={rsvp.guestName} onChange={(e) => rsvp.setGuestName(e.target.value)} /></label>
                  <fieldset className="mz-field">
                    <legend>Saya</legend>
                    {([["ATTENDING", "akan hadir"], ["MAYBE", "belum bisa memastikan"], ["NOT_ATTENDING", "berhalangan hadir"]] as Array<[RsvpStatus, string]>).map(([v, l]) => (
                      <label key={v} className="mz-tick"><input type="radio" name="mz-status" checked={rsvp.status === v} onChange={() => rsvp.setStatus(v)} /><i />{l}</label>
                    ))}
                  </fieldset>
                  {rsvp.status !== "NOT_ATTENDING" && (
                    <div className="mz-field">
                      <span>Jumlah tamu</span>
                      <div className="mz-count mt-1">
                        <button type="button" aria-label="Kurangi tamu" onClick={() => rsvp.setCount(Math.max(1, rsvp.count - 1))}>−</button>
                        <output aria-live="polite">{rsvp.count}</output>
                        <button type="button" aria-label="Tambah tamu" onClick={() => rsvp.setCount(Math.min(10, rsvp.count + 1))}>+</button>
                      </div>
                    </div>
                  )}
                  <label className="mz-field"><span>Nomor WhatsApp (boleh dikosongkan)</span><input type="tel" autoComplete="tel" value={rsvp.phone} onChange={(e) => rsvp.setPhone(e.target.value)} /></label>
                  <label className="mz-field"><span>Pesan untuk {names[0]} dan {names[1]}</span><textarea rows={4} value={rsvp.message} onChange={(e) => rsvp.setMessage(e.target.value)} /></label>
                  {rsvp.error && <p role="alert" className="mt-4 font-bold">{rsvp.error}</p>}
                  <button type="submit" className="mz-btn mt-7" disabled={rsvp.submitting}>{rsvp.submitting ? "Mengirim..." : "Kirim kartu"}</button>
                </form>
              )}
            </motion.div>
            {folio(key)}
          </section>
        );

      case "guestbook":
        return (
          <section key={key} data-mz={key} className="mz-page">
            <div className="mz-in">
              <h2 className="mz-title mb-8">Surat pembaca</h2>
              {rsvp.wishes.length === 0 ? (
                <p className="text-[19px]">Belum ada surat yang masuk. Kirim yang pertama lewat kartu balasan.</p>
              ) : (
                <ul className="mz-letters">
                  {rsvp.wishes.slice(0, 40).map((w) => (
                    <li key={w.id}>
                      {w.message && <p className="say text-[18px]">{w.message}</p>}
                      <p className="mt-3"><b>{w.guestName}</b>, {w.status === "ATTENDING" ? "akan hadir" : w.status === "NOT_ATTENDING" ? "berhalangan" : "belum pasti"}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {folio(key)}
          </section>
        );

      case "gift":
        return (
          <section key={key} data-mz={key} className="mz-page">
            <div className="mz-in mz-two">
              <div>
                <h2 className="mz-title">Iklan baris</h2>
                <p className="mt-5 max-w-[30em] text-[18px]">Dicari: doa restu, sebanyak-banyaknya. Bila Anda juga ingin menitipkan hadiah, ini alamatnya.</p>
              </div>
              <div className="mz-ad mt-8">
                {data.bankAccountNo && (
                  <>
                    <p>{data.bankName || "Transfer bank"}</p>
                    <p className="no mt-1">{data.bankAccountNo}</p>
                    <p className="mt-2">a.n. {data.bankAccountName}</p>
                    <button
                      type="button"
                      className="mz-btn mt-5"
                      onClick={async () => {
                        const digits = data.bankAccountNo!.replace(/\D/g, "");
                        const ok = await copyText(digits.length >= 5 ? digits : data.bankAccountNo!);
                        notify(ok ? "Nomor rekening disalin" : `Salin manual: ${data.bankAccountNo}`);
                      }}
                    >
                      Salin nomor
                    </button>
                  </>
                )}
                {data.qrisImageUrl && (
                  <figure className={data.bankAccountNo ? "mt-7 border-t border-black pt-6" : ""}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={data.qrisImageUrl} alt="Kode QRIS" loading="lazy" className="w-full max-w-[250px]" />
                    <figcaption className="mt-2">Pindai QRIS dengan aplikasi bank atau dompet digital.</figcaption>
                  </figure>
                )}
              </div>
            </div>
            {folio(key)}
          </section>
        );

      case "liveStream":
        return (
          <section key={key} data-mz={key} className="mz-page mz-ink">
            <div className="mz-in">
              <h2 className="text-[2.8rem]">{studioConfig.liveStreamTitle || "Siaran langsung"}</h2>
              {studioConfig.liveStreamTime && <p className="mt-3 text-[19px]">{studioConfig.liveStreamTime}</p>}
              <a className="mz-btn mt-6" style={{ background: "#fff", color: "#111" }} href={studioConfig.liveStreamUrl || undefined} target="_blank" rel="noopener noreferrer">Tonton siaran</a>
            </div>
            {folio(key)}
          </section>
        );

      case "closing":
        return (
          <footer key={key} data-mz={key} className="mz-spot relative overflow-hidden px-5 pb-28 pt-16">
            <div className="mz-in">
              {personalizedGuest?.qrDataUrl && (
                <div className="mb-14 w-fit bg-white p-4 text-[#111]">
                  <p className="font-bold">Tanda masuk {personalizedGuest.name}</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={personalizedGuest.qrDataUrl} alt="Kode QR check-in" loading="lazy" className="mt-2 h-44 w-44" />
                  <p className="mt-2">Tunjukkan kepada penerima tamu.</p>
                </div>
              )}
              <p className="mz-serif mz-quote">
                {data.closingMessage || "Kehadiran dan doa restu Anda adalah kehormatan bagi kami sekeluarga."}
              </p>
              <p className="mz-serif mz-fit mt-10" style={{ ...len(...names), "--mz-size": "4.4rem" } as CSSProperties}>{both}</p>
              <div className="mt-14 flex items-end justify-between gap-6">
                <p className="max-w-[16em] text-[15px]">SAH hanya terbit sekali. Dibuat dengan EverAfter, tema {template.name}.</p>
                <div className="shrink-0 bg-white p-2 text-[#111]"><Barcode seed={targetIso || data.slug || "0"} className="h-14 w-28" /></div>
              </div>
            </div>
          </footer>
        );

      default:
        return null;
    }
  };

  const indexLabels: Partial<Record<StudioSectionKey, string>> = {
    couple: "Mempelai", loveStory: "Cerita sampul", events: "Susunan acara", gallery: "Lookbook", rsvp: "Kartu balasan", guestbook: "Surat pembaca", gift: "Iklan baris",
  };
  const pin = contained ? "absolute" : "fixed";
  const dropped = reduced ? 0 : editions.length;

  return (
    <div ref={rootRef} className={`mz ${contained ? "h-full overflow-hidden" : "min-h-screen"}`} style={vars} data-reduced={reduced}>
      <SmoothScroll enabled={!contained && !onlyRsvp && studioConfig.smoothScroll !== false} />

      <div ref={scrollerRef} className={contained ? "relative h-full overflow-y-auto overflow-x-hidden overscroll-contain" : "relative"}>
        <main key={`${template.code}-${motionReplayKey}`} className="mz-main" inert={!opened || indexOpen}>
          {onlyRsvp && (
            <header className="px-5 pb-8 pt-10">
              <h1 className="mz-fit" style={{ ...len(...names), "--mz-size": "3.4rem" } as CSSProperties}>{both}</h1>
            </header>
          )}
          {order.map(renderSection)}
        </main>
      </div>

      {opened && !onlyRsvp && !indexOpen && (
        <button type="button" className={`mz-tab ${pin}`} onClick={() => setIndexOpen(true)}>Daftar isi</button>
      )}

      <AnimatePresence>
        {indexOpen && (
          <motion.nav
            key="mz-index"
            className={`mz-index ${pin}`}
            aria-label="Daftar isi"
            data-lenis-prevent
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: reduced ? 0 : 0.38, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="mx-auto max-w-[640px]">
              <button type="button" className="mz-link mb-6" autoFocus onClick={() => setIndexOpen(false)}>Tutup</button>
              {order.filter((k) => indexLabels[k]).map((k) => (
                <button key={k} type="button" className="row" onClick={() => goTo(k)}><b>{PAGE[k]}</b>{indexLabels[k]}</button>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      <InvitationMusicPlayer
        enabled={musicOn}
        musicUrl={data.musicUrl}
        musicTitle={data.musicTitle}
        musicMode={studioConfig.musicMode}
        musicLoop={studioConfig.musicLoop}
        musicStartSeconds={studioConfig.musicStartSeconds}
        musicAutoplayAfterOpen={studioConfig.musicAutoplayAfterOpen}
        quranVerseTitle={studioConfig.musicMode === "quran" ? verse?.surahName : undefined}
        qariName={studioConfig.musicMode === "quran" ? verse?.qariName : undefined}
        started={musicStarted}
        volume={studioConfig.musicVolume}
        accentColor="#111111"
        surfaceColor="#FFFFFF"
        textColor="#111111"
        contained={contained}
        positionClassName={`${pin} bottom-4 right-3 z-[61]`}
      />

      {!opened && (
        <div
          key={`cover-${openingResetKey}`}
          className={`mz-desk ${pin}`}
          role="dialog"
          aria-label="Sampul undangan"
          data-turning={phase === "turning"}
          data-framed={contained}
          onClick={() => phase === "turning" && setPhase("open")}
        >
          <div className="mz-desk-top" />
          <div className="mz-pile">
            {phase === "closed" &&
              !reduced &&
              editions.map((ed, i) => (
                <div
                  key={i}
                  className="mz-sheet mz-sheet-drop"
                  aria-hidden="true"
                  style={{ "--ink": ed.ink, "--on": ed.on, "--dx": `${i % 2 ? 14 : -12}%`, "--dr": `${i % 2 ? 8 : -9}deg`, animationDelay: `${i * 0.36}s` } as CSSProperties}
                >
                  <p className="mz-mast">SAH</p>
                  <div className="mz-cover-photo"><Photo src={ed.photo} alt="" eager /></div>
                </div>
              ))}
            <motion.div
              className="mz-leaf"
              initial={false}
              animate={phase === "turning" && !reduced ? { rotateY: -172, x: "-6%" } : { rotateY: 0, x: "0%" }}
              transition={{ duration: phase === "turning" ? 1.45 : 0, ease: [0.55, 0.05, 0.3, 1] }}
            >
              <div
                className={`mz-sheet ${reduced ? "" : "mz-sheet-drop"}`}
                style={{ "--ink": spot, "--on": suggestReadableTextColor(spot), "--dx": "10%", "--dr": "7deg", animationDelay: `${dropped * 0.36}s` } as CSSProperties}
              >
                <div className="mz-strap" suppressHydrationWarning><span>{edition ? `Edisi ${edition}` : "Edisi tunggal"}</span><span>Harga: doa restu</span></div>
                <p className="mz-mast" aria-hidden="true">SAH</p>
                <div className="mz-cover-photo">
                  {coverPhoto ? <Photo src={coverPhoto} alt="" eager /> : null}
                  <div className="mz-cover-lines">
                    <p className="mz-serif mz-cover-names" style={len(...names)}>{names[0]}<br />& {names[1]}</p>
                    <div className="mz-label">
                      <p className="text-[15px]">{studioConfig.guestGreetingPrefix || "Kepada Yth."}</p>
                      <p className="text-[18px] font-bold">{personalizedGuest?.name || "Tamu Undangan"}</p>
                    </div>
                    <button type="button" className="mz-btn mt-4 w-full" onClick={openMagazine} disabled={phase !== "closed"}>Buka majalah</button>
                  </div>
                </div>
                <div className="mz-gloss" aria-hidden="true" />
              </div>
              <div className="mz-leaf-back" aria-hidden="true" />
            </motion.div>
          </div>
        </div>
      )}

      <FolioLightbox
        items={data.media}
        index={lightboxIdx}
        onChange={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
        contained={contained}
        headingFont="var(--mz-display)"
        reduced={reduced}
      />

      {notice && (
        <p role="status" className={`${pin} inset-x-0 bottom-[84px] z-[90] mx-auto w-fit max-w-[82%] bg-[#111] px-5 py-3 text-center text-white`}>{notice}</p>
      )}
    </div>
  );
}
