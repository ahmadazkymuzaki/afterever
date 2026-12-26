"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useTransform, useVelocity, useSpring } from "framer-motion";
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
  getContrastRatio,
  isSafeExternalHttpUrl,
  resolveFontFamilyCss,
  suggestReadableTextColor,
} from "@/lib/invitations/types";
import { SmoothScroll, smoothScrollTo, useSmoothScrollLock } from "@/components/motion/smooth-scroll";
import { InvitationMusicPlayer } from "../invitation-music-player";
import { FolioLightbox } from "../editorial/folio-lightbox";
import { copyText, useCountdown, useRsvp, type InvitationMode, type RsvpStatus } from "../shared/use-invitation-core";
import { callName, longestWord, parseStory, useBodyLock, useNotice, useStageMetrics, type StoryItem } from "../shared/use-bespoke-shell";
import { Blencong, Gong, INK, Joglo, Kayon, KayonPortrait, Mountains, POSES, Puppet, Tree, type Pose } from "./wayang-art";
import "./wayang-kelir.css";

export interface WayangKelirProps {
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

const CLOTH = "#F0CB8E";
const ACCENT = "#8E2A1B";
const SCENE_KINDS = ["tree", "mountains", "joglo", "kayon"] as const;

/** Colours saved before the redesign were picked for a dark page; ignore the ones that vanish on cloth. */
const readableOnCloth = (hex: string | null | undefined, fallback: string) =>
  hex && getContrastRatio(hex, "#E2A85F") >= 4.5 ? hex : fallback;

const wkLen = (...t: string[]) => longestWord("--wk-len", ...t);

/** Shadow focus reveal. Content is plain and visible until the browser takes over. */
function Focus({ children, className = "", reduced }: { children: ReactNode; className?: string; reduced: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    el.dataset.far = "true";
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        el.dataset.far = "false";
        io.disconnect();
      },
      { threshold: 0.06 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.dataset.far = "false";
    };
  }, [reduced]);
  return (
    <div ref={ref} className={`wk-focus ${className}`}>
      {children}
    </div>
  );
}

const HERO_START_M: Pose = { ...POSES.rest, x: -0.1, depth: 1 };
const HERO_START_F: Pose = { ...POSES.rest, x: 1.1, depth: 1 };

function HeroStage({ playing, reduced }: { playing: boolean; reduced: boolean }) {
  const m = useRef<Pose>({ ...HERO_START_M });
  const f = useRef<Pose>({ ...HERO_START_F });
  useEffect(() => {
    if (!playing) {
      m.current = { ...HERO_START_M };
      f.current = { ...HERO_START_F };
      return;
    }
    m.current = { ...POSES.waist, x: 0.27 };
    f.current = { ...POSES.rest, x: 0.73 };
    // They bow to the guest, then face each other.
    const a = window.setTimeout(() => {
      m.current = { ...POSES.sembah, x: 0.27 };
      f.current = { ...POSES.sembah, x: 0.73 };
    }, reduced ? 0 : 1300);
    const b = window.setTimeout(() => {
      m.current = { ...POSES.reach, sf: -58, x: 0.26 };
      f.current = { ...POSES.waist, x: 0.74 };
    }, reduced ? 0 : 3700);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [playing, reduced]);
  return (
    <div className="wk-stage wk-hero-stage">
      <Puppet kind="male" target={m} start={HERO_START_M} reduced={reduced} />
      <Puppet kind="female" target={f} start={HERO_START_F} reduced={reduced} />
    </div>
  );
}

function posesFor(scene: number, total: number): [Omit<Pose, "x">, Omit<Pose, "x">, number] {
  const last = scene === total - 1;
  const closeness = total === 1 ? 1 : scene / (total - 1);
  const x = 0.1 + closeness * 0.18;
  if (last) return [POSES.sembah, POSES.sembah, 0.15];
  const cycle = scene % 3;
  if (cycle === 0) return [POSES.waist, POSES.rest, x];
  if (cycle === 1) return [POSES.reach, POSES.waist, x];
  return [POSES.reach, POSES.reach, x];
}

function Lakon({ items, names, reduced }: { items: StoryItem[]; names: [string, string]; reduced: boolean }) {
  const [scene, setScene] = useState(0);
  const blocks = useRef<Array<HTMLElement | null>>([]);
  const first = posesFor(0, items.length);
  const startM: Pose = { ...first[0], x: first[2] };
  const startF: Pose = { ...first[1], x: 1 - first[2] };
  const m = useRef<Pose>(startM);
  const f = useRef<Pose>(startF);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setScene(Number((e.target as HTMLElement).dataset.scene));
      },
      { rootMargin: "-66% 0px -30% 0px" }
    );
    blocks.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [items.length]);

  useEffect(() => {
    const [pm, pf, x] = posesFor(scene, items.length);
    m.current = { ...pm, x };
    f.current = { ...pf, x: 1 - x };
  }, [scene, items.length]);

  const kind = scene === items.length - 1 ? "kayon" : SCENE_KINDS[scene % 3];
  return (
    <section data-wk="lakon" className="wk-lakon">
      <div className="wk-pad wk-col pb-8 pt-24">
        <Focus reduced={reduced}>
          <h2 className="wk-title" style={wkLen(...names)}>
            Lakon {names[0]} dan {names[1]}
          </h2>
        </Focus>
      </div>
      <div className="wk-lakon-stage">
        <div className="wk-hem" />
        <div className="wk-stage wk-lakon-view" aria-hidden="true">
          <div className="wk-prop inset-x-0 mx-auto h-[86%] w-fit" data-on={kind === "tree"}><Tree className="h-full w-auto" /></div>
          <div className="wk-prop inset-x-0 h-[62%]" data-on={kind === "mountains"}><Mountains className="mx-auto h-full w-full" /></div>
          <div className="wk-prop inset-x-0 h-[70%]" data-on={kind === "joglo"}><Joglo className="mx-auto h-full w-full" /></div>
          <div className="wk-prop inset-x-0 mx-auto h-[92%] w-fit" data-on={kind === "kayon"}><Kayon className="h-full w-auto" /></div>
          <Puppet look="shadow" kind="male" target={m} start={startM} reduced={reduced} />
          <Puppet look="shadow" kind="female" target={f} start={startF} reduced={reduced} />
        </div>
        <div className="wk-debog" />
      </div>
      <div className="wk-pad wk-col">
        {items.map((s, i) => (
          <article
            key={i}
            className="wk-babak"
            data-scene={i}
            ref={(el) => {
              blocks.current[i] = el;
            }}
          >
            {s.when && <p style={{ color: "var(--wk-accent)" }} className="text-[1.3rem] font-semibold">{s.when}</p>}
            <h3 className="mt-1 text-[2.3rem]">{s.title}</h3>
            <p className="mt-3 text-[1.12rem]">{s.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

const PLANT = [
  { h: 0.86, w: 0.72 },
  { h: 0.74, w: 1.18 },
  { h: 0.62, w: 0.78 },
  { h: 0.55, w: 1.35 },
  { h: 0.66, w: 0.74 },
  { h: 0.8, w: 0.7 },
];

function Simpingan({ media, onOpen, reduced }: { media: InvitationRenderData["media"]; onOpen: (i: number) => void; reduced: boolean }) {
  const strip = useRef<HTMLDivElement | null>(null);
  const { scrollX } = useScroll({ container: strip });
  const speed = useVelocity(scrollX);
  const tilt = useSpring(useTransform(speed, [-1600, 0, 1600], [9, 0, -9]), { stiffness: 140, damping: 9 });
  const step = (dir: number) => strip.current?.scrollBy({ left: dir * strip.current.clientWidth * 0.7, behavior: reduced ? "auto" : "smooth" });
  return (
    <section data-wk="gallery" className="pt-24">
      <div className="wk-pad wk-wide flex flex-wrap items-end justify-between gap-x-6">
        <Focus reduced={reduced}>
          <h2 className="wk-title">Simpingan foto</h2>
        </Focus>
        {media.length > 2 && (
          <div className="flex gap-6">
            <button type="button" className="wk-link" onClick={() => step(-1)}>Sebelumnya</button>
            <button type="button" className="wk-link" onClick={() => step(1)}>Berikutnya</button>
          </div>
        )}
      </div>
      <div ref={strip} className="wk-simping mt-6" tabIndex={0} role="group" aria-label="Deretan foto, geser ke samping">
        {media.map((item, i) => {
          const p = PLANT[i % PLANT.length]!;
          return (
            <div key={item.id}>
              <motion.button
                type="button"
                onClick={() => onOpen(i)}
                aria-label={item.caption ? `Buka foto: ${item.caption}` : `Buka foto ${i + 1}`}
                style={{ height: `${p.h * 100}%`, aspectRatio: String(p.w), rotate: reduced ? 0 : tilt }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.url} alt={item.caption || `Foto ${i + 1}`} loading="lazy" draggable={false} />
              </motion.button>
              <i aria-hidden="true" />
            </div>
          );
        })}
      </div>
      <div className="wk-debog" />
    </section>
  );
}

function Chest({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setOpen(true), { threshold: 0.35 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="mt-24">
      <div className="wk-kothak-lid" data-open={open} aria-hidden="true" />
      <div className="wk-kothak">{children}</div>
    </div>
  );
}

function Closing({ children, reduced }: { children: ReactNode; reduced: boolean }) {
  // Tancep kayon: the kayon is planted at centre stage and the night is over.
  return (
    <div className="wk-stage mt-10 pt-4">
      <motion.div
        className="mx-auto w-fit"
        initial={false}
        whileInView={reduced ? undefined : { y: ["-70%", "4%", "0%"], rotate: [-7, 2.5, 0] }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 1.7, times: [0, 0.72, 1], ease: [0.5, 0, 0.3, 1] }}
      >
        <Kayon className="h-[430px] w-auto" />
      </motion.div>
      {children}
    </div>
  );
}

export function WayangKelir({
  template,
  data,
  studioConfig,
  mode,
  personalizedGuest,
  onlyRsvp = false,
  contained = false,
  openingResetKey = 0,
  motionReplayKey = 0,
}: WayangKelirProps) {
  const osReduced = useReducedMotion();
  const reduced = useMemo(
    () => resolveEffectiveMotionProfile(template, studioConfig, Boolean(osReduced)).reduced,
    [template, studioConfig, osReduced]
  );

  const button = studioConfig.buttonColor || template.palette.buttonBg;
  const customHeading = data.settings.fontHeading && data.settings.fontHeading !== "Cinzel" ? data.settings.fontHeading : template.typography.headingFont;
  const customBody = data.settings.fontBody && data.settings.fontBody !== "Lora" ? data.settings.fontBody : template.typography.bodyFont;
  const accent = readableOnCloth(data.settings.primaryColor, ACCENT);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const { stage, topOffset } = useStageMetrics(rootRef, contained, mode);

  const vars = {
    "--wk-cloth": CLOTH,
    "--wk-shadow": INK,
    "--wk-ink": readableOnCloth(studioConfig.textColor, INK),
    "--wk-accent": accent,
    "--wk-btn": button,
    "--wk-btn-text": suggestReadableTextColor(button),
    "--wk-display": resolveFontFamilyCss(customHeading, "heading"),
    "--wk-body": resolveFontFamilyCss(customBody, "body"),
    "--stage": stage,
    "--wk-top": `${topOffset}px`,
  } as CSSProperties;

  // Cover: dark -> lit (lamp burns, kayon is lifted) -> open
  const [phase, setPhase] = useState<"dark" | "lit" | "open">(onlyRsvp ? "open" : "dark");
  const [musicStarted, setMusicStarted] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toastMsg, notify] = useNotice();
  const [active, setActive] = useState("hero");
  const opened = phase === "open";

  useEffect(() => {
    if (openingResetKey > 0) {
      setPhase(onlyRsvp ? "open" : "dark");
      setMusicStarted(false);
      scrollerRef.current?.scrollTo({ top: 0 });
    }
  }, [openingResetKey, onlyRsvp]);

  useEffect(() => {
    if (phase !== "lit") return;
    const id = window.setTimeout(() => setPhase("open"), reduced ? 250 : 2700);
    return () => window.clearTimeout(id);
  }, [phase, reduced]);

  useSmoothScrollLock(!opened);
  useSmoothScrollLock(lightboxIdx !== null);
  useBodyLock(!contained && !opened);

  // The night passes as the guest scrolls.
  // Measured by hand: useScroll took the page length while the cover still locked scrolling and never
  // noticed the page grow, so the night never came.
  const scrollYProgress = useMotionValue(0);
  useEffect(() => {
    const scroller = contained ? scrollerRef.current : null;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const top = scroller ? scroller.scrollTop : window.scrollY;
      const max = scroller ? scroller.scrollHeight - scroller.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
      scrollYProgress.set(max > 0 ? Math.min(1, Math.max(0, top / max)) : 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const target: Window | HTMLElement = scroller ?? window;
    target.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    measure();
    return () => {
      target.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [contained, opened, scrollYProgress]);
  const deep = useTransform(scrollYProgress, [0.12, 0.42, 0.7, 0.86], [0, 1, 1, 0]);
  const dawn = useTransform(scrollYProgress, [0.66, 0.95], [0, 1]);

  useEffect(() => {
    if (!opened) return;
    const els = Array.from(rootRef.current?.querySelectorAll<HTMLElement>("[data-wk]") ?? []);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.wk || "hero");
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [opened, motionReplayKey]);

  const rsvp = useRsvp(data, mode, personalizedGuest, notify);
  const targetIso = data.akadDate || data.receptionDate;
  const left = useCountdown(targetIso);
  const names: [string, string] = [callName(data.partner1FullName), callName(data.partner2FullName)];
  const musicOn = data.settings.enableMusic && studioConfig.musicMode !== "none";
  const verse = useMemo(() => {
    if (studioConfig.musicMode === "quran") return getQuranVerseById(studioConfig.quranVerseId) ?? getQuranVerseByUrl(data.musicUrl);
    return /assalam/i.test(studioConfig.greetingTitle) ? getQuranVerseById("ar-rum-21") : undefined;
  }, [studioConfig.musicMode, studioConfig.quranVerseId, studioConfig.greetingTitle, data.musicUrl]);

  const story = useMemo(() => parseStory(data.loveStory, (i) => `Babak ${i + 1}`), [data.loveStory]);

  const goTo = (id: string) => {
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-wk="${id}"]`);
    if (!el) return;
    if (!contained && smoothScrollTo(el)) return;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const light = () => {
    if (phase !== "dark") return;
    setPhase("lit");
    if (musicOn && studioConfig.musicAutoplayAfterOpen !== false) setMusicStarted(true);
  };

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const datePart = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", opts).format(new Date(iso));
  const showGift = data.settings.showDigitalGift && Boolean(data.bankAccountNo || data.qrisImageUrl);
  const showGallery = data.settings.showGallery && data.media.length > 0;

  const renderSection = (key: StudioSectionKey): ReactNode => {
    if (onlyRsvp && key !== "rsvp" && key !== "guestbook") return null;
    switch (key) {
      case "hero":
        return (
          <section key={key} data-wk="hero" className="wk-hero">
            <div className="flex justify-center"><Blencong lit={opened} className="h-[84px] w-auto" /></div>
            <HeroStage playing={opened} reduced={reduced} />
            <div className="wk-debog" />
            <div className="wk-pad wk-wide w-full pb-[132px] pt-5">
              <p className="text-center text-[1.15rem]">{data.headline || "Pernikahan"}</p>
              <h1 className="wk-names mt-2" style={wkLen(...names)}>
                <span>{names[0]}</span>
                <span className="amp">dan</span>
                <span className="b">{names[1]}</span>
              </h1>
              {targetIso && (
                <p className="wk-hero-date mt-4 text-[1.3rem] font-semibold" suppressHydrationWarning>
                  {formatDateLongId(targetIso)}
                </p>
              )}
            </div>
          </section>
        );

      case "greeting":
        return (
          <section key={key} className="wk-pad wk-col py-16">
            <Focus reduced={reduced}>
              <h2 className="text-[2.1rem]">{studioConfig.greetingTitle}</h2>
              {verse && (
                <blockquote className="mt-7">
                  <p dir="rtl" lang="ar" className="text-[1.6rem] leading-[2.1]">{verse.arabicText}</p>
                  <p className="mt-4">{verse.indonesianTranslation}</p>
                  <footer className="mt-2 font-semibold">{verse.surahName}</footer>
                </blockquote>
              )}
              <p className="mt-6 text-[1.18rem]">{studioConfig.greetingBody}</p>
            </Focus>
          </section>
        );

      case "couple":
        return (
          <section key={key} data-wk="couple" className="wk-pad wk-wide pb-10 pt-14">
            <div className="wk-mempelai">
              {[
                { full: data.partner1FullName, call: names[0], parents: data.partner1Parents, photo: data.partner1PhotoUrl },
                { full: data.partner2FullName, call: names[1], parents: data.partner2Parents, photo: data.partner2PhotoUrl },
              ].map((p, i) => (
                <div key={i} className={i ? "r" : ""}>
                  <Focus reduced={reduced}>
                    <KayonPortrait uid={`portrait-${i}`} src={p.photo} alt={`Foto ${p.full}`} initial={p.call.charAt(0)} />
                  </Focus>
                  <Focus reduced={reduced} className="mt-2">
                    <h2 className="wk-fit" style={wkLen(p.full)}>{p.full}</h2>
                    {p.parents && <p className={`mt-3 max-w-[30ch] text-[1.08rem] ${i ? "ml-auto" : ""}`}>{p.parents}</p>}
                  </Focus>
                </div>
              ))}
            </div>
          </section>
        );

      case "loveStory":
        if (!data.settings.showLoveStory || story.length === 0) return null;
        return <Lakon key={key} items={story} names={names} reduced={reduced} />;

      case "countdown":
        if (!data.settings.showCountdown || !targetIso) return null;
        return (
          <section key={key} className="wk-pad pb-6 pt-28">
            {left.done ? (
              <h2 className="wk-title text-center">Gong sudah ditabuh</h2>
            ) : (
              <div className="wk-gayor" role="timer" aria-label={`${left.days} hari lagi`}>
                <Gong label="hari">{left.days}</Gong>
                <Gong label="jam">{pad2(left.hours)}</Gong>
                <Gong label="menit">{pad2(left.mins)}</Gong>
                <Gong label="detik" beat={reduced ? undefined : left.secs}>{pad2(left.secs)}</Gong>
              </div>
            )}
          </section>
        );

      case "events": {
        const events = [
          { k: "akad", title: data.akadTitle || "Akad Nikah", iso: data.akadDate, time: data.akadTime, venue: data.akadVenue, address: data.akadAddress },
          { k: "resepsi", title: data.receptionTitle || "Resepsi Pernikahan", iso: data.receptionDate, time: data.receptionTime, venue: data.receptionVenue, address: data.receptionAddress },
        ].filter((e) => e.iso || e.venue);
        if (events.length === 0) return null;
        return (
          <section key={key} data-wk="events" className="pt-20">
            <Focus reduced={reduced}><Joglo className="mx-auto block w-full max-w-[1040px]" /></Focus>
            <div className="wk-debog" />
            <div className="wk-pad wk-wide pt-4">
              {events.map((ev) => {
                const maps = buildMapsUrl(data.googleMapsUrl, ev.venue, ev.address);
                const cal = buildGoogleCalendarUrl({ title: `${ev.title} ${names[0]} & ${names[1]}`, dateIso: ev.iso, timeText: ev.time, venue: ev.venue, address: ev.address });
                return (
                  <article key={ev.k} className="wk-event">
                    {ev.iso && (
                      <Focus reduced={reduced} className="date">
                        <p className="day" suppressHydrationWarning>{datePart(ev.iso, { day: "numeric" })}</p>
                      </Focus>
                    )}
                    <div className="self-end">
                      {ev.iso && (
                        <p className="text-[1.3rem] leading-tight" suppressHydrationWarning>
                          {datePart(ev.iso, { weekday: "long" })}
                          <br />
                          {datePart(ev.iso, { month: "long", year: "numeric" })}
                        </p>
                      )}
                      {ev.time && <p className="mt-1 text-[1.3rem] font-semibold leading-tight" style={{ color: "var(--wk-accent)" }}>{ev.time}</p>}
                    </div>
                    <div className="rest mt-4">
                      <h2 className="text-[2.6rem]">{ev.title}</h2>
                      {ev.venue && <p className="mt-3 text-[1.2rem] font-semibold">{ev.venue}</p>}
                      {ev.address && <p className="mt-1">{ev.address}</p>}
                      <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-2">
                        {maps && <a className="wk-btn" href={maps} target="_blank" rel="noopener noreferrer">Petunjuk arah</a>}
                        {cal && <a className="wk-link" href={cal} target="_blank" rel="noopener noreferrer">Simpan ke kalender</a>}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      }

      case "gallery":
        return showGallery ? <Simpingan key={key} media={data.media} onOpen={setLightboxIdx} reduced={reduced} /> : null;

      case "rsvp":
        if (!data.settings.showRsvp) return null;
        return (
          <section key={key} data-wk="rsvp" className="wk-pad wk-col pt-24">
            <Focus reduced={reduced}>
              <h2 className="wk-title">Kabari kehadiran Anda</h2>
            </Focus>
            {mode !== "live" && <p className="mt-4">Ini halaman contoh. Jawaban yang dikirim di sini tidak disimpan.</p>}
            {rsvp.submitted ? (
              <div className="mt-8 border-y-[3px] border-[color:var(--wk-shadow)] py-8" role="status">
                <h3 className="text-[2.2rem]">Matur nuwun</h3>
                <p className="mt-2">Kabar dan doa Anda sudah kami terima.</p>
                <button type="button" className="wk-link mt-3" onClick={() => rsvp.setSubmitted(false)}>Kirim ucapan lain</button>
              </div>
            ) : (
              <form onSubmit={rsvp.submit} className="mt-8 grid gap-6">
                <label className="wk-field"><span>Nama</span><input required autoComplete="name" value={rsvp.guestName} onChange={(e) => rsvp.setGuestName(e.target.value)} /></label>
                <fieldset>
                  <legend className="mb-1 text-[16px]">Kehadiran</legend>
                  <div className="wk-choice">
                    {([["ATTENDING", "Hadir"], ["MAYBE", "Masih ragu"], ["NOT_ATTENDING", "Berhalangan"]] as Array<[RsvpStatus, string]>).map(([v, l]) => (
                      <label key={v}><input type="radio" name="wk-status" checked={rsvp.status === v} onChange={() => rsvp.setStatus(v)} />{l}</label>
                    ))}
                  </div>
                </fieldset>
                {rsvp.status !== "NOT_ATTENDING" && (
                  <div>
                    <p className="mb-1 text-[16px]">Jumlah tamu</p>
                    <div className="wk-count">
                      <button type="button" aria-label="Kurangi tamu" onClick={() => rsvp.setCount(Math.max(1, rsvp.count - 1))}>−</button>
                      <output aria-live="polite" className="text-[1.3rem] font-semibold">{rsvp.count}</output>
                      <button type="button" aria-label="Tambah tamu" onClick={() => rsvp.setCount(Math.min(10, rsvp.count + 1))}>+</button>
                    </div>
                  </div>
                )}
                <label className="wk-field"><span>Nomor WhatsApp (boleh dikosongkan)</span><input inputMode="tel" autoComplete="tel" value={rsvp.phone} onChange={(e) => rsvp.setPhone(e.target.value)} /></label>
                <label className="wk-field"><span>Ucapan dan doa</span><textarea rows={4} value={rsvp.message} onChange={(e) => rsvp.setMessage(e.target.value)} /></label>
                {rsvp.error && <p role="alert" className="font-semibold" style={{ color: "var(--wk-accent)" }}>{rsvp.error}</p>}
                <div><button type="submit" className="wk-btn" disabled={rsvp.submitting}>{rsvp.submitting ? "Mengirim..." : "Kirim kabar"}</button></div>
              </form>
            )}
          </section>
        );

      case "guestbook":
        if (!data.settings.showGuestbook) return null;
        return (
          <section key={key} className="wk-pad wk-col pb-6 pt-20">
            <h2 className="wk-fit" style={wkLen(...names)}>{rsvp.wishes.length > 0 ? `${rsvp.wishes.length} doa untuk ${names[0]} dan ${names[1]}` : "Jadilah yang pertama mendoakan"}</h2>
            <ul className="mt-6 max-h-[560px] overflow-y-auto border-t-[3px] border-[color:var(--wk-shadow)]" tabIndex={0} aria-label="Ucapan tamu">
              {rsvp.wishes.map((w) => (
                <li key={w.id} className="border-b border-[color:var(--wk-shadow)] py-5">
                  {w.message && <p className="text-[1.15rem]">{w.message}</p>}
                  <p className="mt-2 text-[16px]"><strong>{w.guestName}</strong>, {w.status === "ATTENDING" ? "akan hadir" : w.status === "NOT_ATTENDING" ? "berhalangan" : "masih ragu"}</p>
                </li>
              ))}
            </ul>
          </section>
        );

      case "gift":
        if (!showGift) return null;
        return (
          <section key={key} data-wk="gift" className="wk-pad wk-col pt-24">
            <Focus reduced={reduced}>
              <h2 className="wk-title">Kothak kado</h2>
              <p className="mt-4 text-[1.1rem]">Doa Anda sudah lebih dari cukup. Bila ingin menitipkan tanda kasih, kothak ini terbuka.</p>
            </Focus>
            <Chest>
              {data.bankAccountNo && (
                <div>
                  <p>{data.bankName || "Transfer bank"}</p>
                  <p className="wk-display mt-1 break-words text-[2.1rem] tabular-nums">{data.bankAccountNo}</p>
                  <p className="mt-1">a.n. {data.bankAccountName}</p>
                  <button
                    type="button"
                    className="wk-btn mt-5"
                    style={{ background: "#F4C56D", color: INK }}
                    onClick={async () => {
                      const digits = data.bankAccountNo!.replace(/\D/g, "");
                      const ok = await copyText(digits.length >= 5 ? digits : data.bankAccountNo!);
                      notify(ok ? "Nomor rekening disalin" : `Salin manual: ${data.bankAccountNo}`);
                    }}
                  >
                    Salin nomor
                  </button>
                </div>
              )}
              {data.qrisImageUrl && (
                <figure className="mt-7">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={data.qrisImageUrl} alt="Kode QRIS" loading="lazy" className="w-full max-w-[240px] bg-white p-2" />
                  <figcaption className="mt-2">Pindai dengan aplikasi bank atau dompet digital.</figcaption>
                </figure>
              )}
            </Chest>
          </section>
        );

      case "liveStream":
        if (!studioConfig.liveStreamUrl || !isSafeExternalHttpUrl(studioConfig.liveStreamUrl)) return null;
        return (
          <section key={key} className="wk-pad wk-col pt-20">
            <h2 className="text-[2.2rem]">{studioConfig.liveStreamTitle || "Siaran langsung"}</h2>
            {studioConfig.liveStreamTime && <p className="mt-2">{studioConfig.liveStreamTime}</p>}
            <a className="wk-btn mt-5" href={studioConfig.liveStreamUrl} target="_blank" rel="noopener noreferrer">Tonton dari rumah</a>
          </section>
        );

      case "closing":
        return (
          <footer key={key} data-wk="closing" className="pt-24">
            {personalizedGuest?.qrDataUrl && (
              <div className="wk-pad wk-col mb-12">
                <h2 className="text-[2rem]">Tiket masuk {personalizedGuest.name}</h2>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={personalizedGuest.qrDataUrl} alt="Kode QR check-in" loading="lazy" className="mt-4 h-44 w-44 bg-white p-2" />
                <p className="mt-2">Tunjukkan kode ini kepada penerima tamu.</p>
              </div>
            )}
            <div className="wk-pad wk-col">
              <p className="text-[1.2rem]">{data.closingMessage || "Kehadiran dan doa restu Anda adalah kehormatan bagi kami sekeluarga."}</p>
            </div>
            <Closing reduced={reduced}><div className="wk-debog" /></Closing>
            <div className="wk-pad pb-32 pt-10 text-center" style={{ background: INK, color: "#FBE5BD" }}>
              <p className="wk-display wk-fit" style={wkLen(...names)}>{names[0]} dan {names[1]}</p>
              <p className="mt-6 text-[15px] opacity-80">Dibuat dengan EverAfter, tema {template.name}</p>
              <p className="mx-auto mt-2 max-w-[44ch] text-[15px] opacity-70">
                Wayang Arjuna dan Srikandi: Raden Soelardi, koleksi KITLV, Leiden University Library (CC BY 4.0). Gunungan: Hiart (CC0).
              </p>
            </div>
          </footer>
        );

      default:
        return null;
    }
  };

  const order = studioConfig.sectionOrder.length > 0 ? studioConfig.sectionOrder : DEFAULT_SECTION_ORDER;
  const nav = [
    { id: "couple", label: "Mempelai" },
    { id: "lakon", label: "Lakon", show: data.settings.showLoveStory && story.length > 0 },
    { id: "events", label: "Acara" },
    { id: "rsvp", label: "Hadir", show: data.settings.showRsvp },
    { id: "gift", label: "Kado", show: showGift },
  ].filter((n) => n.show !== false);

  const pin = contained ? "absolute" : "fixed";

  return (
    <div ref={rootRef} className={`wk ${contained ? "h-full overflow-hidden" : "min-h-screen"}`} style={vars} data-reduced={reduced}>
      <SmoothScroll enabled={!contained && !onlyRsvp && studioConfig.smoothScroll !== false} />

      <div className={`wk-cloth ${pin}`} aria-hidden="true">
        <div className="wk-night" />
        <motion.div className="wk-deep" style={{ opacity: deep }} />
        <motion.div className="wk-dawn" style={{ opacity: dawn }} />
        <div className="wk-flicker" />
        <div className="wk-weave" />
      </div>

      <div ref={scrollerRef} className={contained ? "relative h-full overflow-y-auto overflow-x-hidden overscroll-contain" : "relative overflow-x-clip"}>
        <main key={`${template.code}-${motionReplayKey}`} className="wk-main" inert={!opened}>
          {onlyRsvp && (
            <header className="wk-pad wk-col pt-12">
              <h1 className="wk-fit" style={wkLen(...names)}>{names[0]} dan {names[1]}</h1>
            </header>
          )}
          {order.map(renderSection)}
        </main>
      </div>

      {opened && !onlyRsvp && (
        <nav className={`wk-nav ${pin}`} aria-label="Navigasi undangan">
          {nav.map((n) => (
            <button key={n.id} type="button" onClick={() => goTo(n.id)} aria-current={active === n.id}>{n.label}</button>
          ))}
        </nav>
      )}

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
        accentColor={INK}
        surfaceColor="#F7DFB3"
        textColor={INK}
        contained={contained}
        positionClassName={`${pin} bottom-[68px] right-3 z-[61]`}
      />

      <AnimatePresence>
        {!opened && (
          <motion.div
            key="wk-cover"
            className={`wk-cover ${pin}`}
            role="dialog"
            aria-label="Sampul undangan"
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.55 }}
            onClick={() => phase === "lit" && setPhase("open")}
          >
            <div className="wk-cover-ember" />
            <motion.div
              className="wk-cover-light"
              initial={{ scale: 0, opacity: 0 }}
              animate={phase === "lit" ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
              transition={{ duration: reduced ? 0 : 1.15, ease: [0.3, 0, 0.2, 1] }}
            />
            <motion.div className="wk-cover-head relative px-6 pt-9 text-center" animate={{ opacity: phase === "lit" ? 0 : 1 }} transition={{ duration: 0.35 }}>
              <p className="text-[17px]">{data.headline || "Pernikahan"}</p>
              <p className="wk-display wk-fit mt-1" style={wkLen(...names)}>{names[0]} dan {names[1]}</p>
            </motion.div>
            <motion.div
              className="kayon px-4 pt-4"
              style={{ transformOrigin: "50% 100%" }}
              animate={
                phase === "lit" && !reduced
                  ? { rotate: [0, 0, -5, 5, -4, 3, 0, 0], scaleX: [1, 1, 1, 1, 1, 1, -1, 1], y: ["0%", "0%", "0%", "-2%", "-2%", "-4%", "-46%", "-165%"] }
                  : { rotate: 0, scaleX: 1, y: "0%" }
              }
              transition={phase === "lit" ? { duration: 2.6, times: [0, 0.3, 0.38, 0.46, 0.54, 0.62, 0.8, 1], ease: "easeInOut" } : { duration: 0 }}
            >
              <Kayon priority />
            </motion.div>
            <motion.div className="relative px-6 pb-9 pt-5 text-center" animate={{ opacity: phase === "lit" ? 0 : 1 }} transition={{ duration: 0.3 }}>
              <p>{studioConfig.guestGreetingPrefix || "Kepada Yth."}</p>
              <p className="mt-0.5 text-[1.35rem] font-semibold leading-tight">{personalizedGuest?.name || "Tamu Undangan"}</p>
              <button type="button" className="wk-btn mt-5" style={{ background: "#F4C56D", color: INK }} onClick={light} disabled={phase !== "dark"}>
                Nyalakan blencong
              </button>
              <p className="mt-2 text-[15px]">Ketuk untuk membuka undangan</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <FolioLightbox
        items={data.media}
        index={lightboxIdx}
        onChange={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
        contained={contained}
        headingFont="var(--wk-display)"
        reduced={reduced}
      />

      <AnimatePresence>
        {toastMsg && (
          <motion.p
            role="status"
            className={`${pin} inset-x-0 bottom-[72px] z-[90] mx-auto w-fit max-w-[80%] px-5 py-3 text-center text-[16px]`}
            style={{ background: INK, color: "#FBE5BD" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {toastMsg}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
