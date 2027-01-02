"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  Heart,
  MapPin,
  MessageSquareHeart,
  Pause,
  Play,
  QrCode,
  Send,
  Sparkles,
  Tv,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CATEGORY_DEFAULT_MOTION_PRESET, resolveEffectiveMotionProfile } from "@/lib/invitations/motion-engine";
import {
  resolveBackdropPhotos,
  resolveMotionTuning,
} from "@/lib/motion/motion-math";
import { buildSrcSet } from "@/lib/media/image-variants";
import { MotionScope } from "@/components/motion/motion-scope";
import { RevealGroup } from "@/components/motion/reveal";
import { ParallaxImage } from "@/components/motion/parallax-image";
import { SectionBackdrop } from "@/components/motion/section-backdrop";
import { CursorGlow } from "@/components/motion/cursor-glow";
import { ScrollProgressLine } from "@/components/motion/scroll-progress-line";
import { SmoothScroll, smoothScrollTo, useSmoothScrollLock } from "@/components/motion/smooth-scroll";
import {
  buildGoogleCalendarUrl,
  buildMapsUrl,
  downloadCalendarIcs,
  formatDateLongId,
} from "@/lib/invitations/event-calendar";
import {
  getQuranVerseById,
  getQuranVerseByUrl,
} from "@/lib/invitations/music-library";
import type {
  TextAnimationType,
  InvitationRenderData,
  PersonalizedGuestInfo,
  StudioCustomization,
  StudioSectionKey,
  TemplateDefinition,
} from "@/lib/invitations/types";
import {
  DEFAULT_SECTION_ORDER,
  getEditorialShadowCss,
  hexWithAlpha,
  isColorDark,
  isSafeExternalHttpUrl,
  resolveFontFamilyCss,
  suggestReadableTextColor,
} from "@/lib/invitations/types";
import { InvitationMusicPlayer } from "./invitation-music-player";
import { InvitationNavbar } from "./invitation-navbar";
import {
  AnimatedCountdownDigit,
  AnimatedHeading,
  GentleFloatingElement,
  MaskedImageReveal,
  MotionSection,
} from "./motion-primitives";
import { InvitationOpeningScreen } from "./opening-screens";
import { AmbientParticles, CornerOrnament, SectionDivider } from "./template-ornaments";
import { MansionExperienceBoundary } from "./mansion-3d/MansionExperienceBoundary";
import { EditorialFolio } from "./editorial/editorial-folio";
import { PampasBlush } from "./boho/pampas-blush";

// Bespoke themes are split into their own chunks so other templates never download them.
// They still render on the server, so the invitation text is in the first HTML.
const WayangKelir = dynamic(() => import("./wayang/wayang-kelir").then((m) => m.WayangKelir));
const MajalahSah = dynamic(() => import("./majalah/majalah-sah").then((m) => m.MajalahSah));
const EleganGrey = dynamic(() => import("./elegan-grey/elegan-grey").then((m) => m.EleganGrey));

const DynamicInteractiveExperience = dynamic(
  () => import("./interactive-experiences").then((m) => m.InteractiveExperienceModule),
  { ssr: false }
);

export interface InvitationRendererProps {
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
  force2dFallback?: boolean;
}

/**
 * Entry point for every invitation surface (live page, demo, studio preview).
 * Templates that declare `renderEngine: "editorial-folio"` get the bespoke magazine-spread
 * experience; everything else uses the shared classic section pipeline below.
 */
export function InvitationRenderer(props: InvitationRendererProps) {
  if (props.template.renderEngine === "editorial-folio" && props.template.experienceMode !== "3d-world") {
    return (
      <EditorialFolio
        template={props.template}
        data={props.data}
        studioConfig={props.studioConfig}
        mode={props.mode}
        personalizedGuest={props.personalizedGuest}
        onlyRsvp={props.onlyRsvp}
        contained={props.contained}
        viewportHint={props.viewportHint}
        openingResetKey={props.openingResetKey}
        motionReplayKey={props.motionReplayKey}
      />
    );
  }
  if (props.template.renderEngine === "pampas-blush" && props.template.experienceMode !== "3d-world") {
    return (
      <PampasBlush
        template={props.template}
        data={props.data}
        studioConfig={props.studioConfig}
        mode={props.mode}
        personalizedGuest={props.personalizedGuest}
        onlyRsvp={props.onlyRsvp}
        contained={props.contained}
        openingResetKey={props.openingResetKey}
        motionReplayKey={props.motionReplayKey}
      />
    );
  }
  if (props.template.renderEngine === "wayang-kelir" && props.template.experienceMode !== "3d-world") {
    return (
      <WayangKelir
        template={props.template}
        data={props.data}
        studioConfig={props.studioConfig}
        mode={props.mode}
        personalizedGuest={props.personalizedGuest}
        onlyRsvp={props.onlyRsvp}
        contained={props.contained}
        openingResetKey={props.openingResetKey}
        motionReplayKey={props.motionReplayKey}
      />
    );
  }
  if (props.template.renderEngine === "majalah-sah" && props.template.experienceMode !== "3d-world") {
    return (
      <MajalahSah
        template={props.template}
        data={props.data}
        studioConfig={props.studioConfig}
        mode={props.mode}
        personalizedGuest={props.personalizedGuest}
        onlyRsvp={props.onlyRsvp}
        contained={props.contained}
        openingResetKey={props.openingResetKey}
        motionReplayKey={props.motionReplayKey}
      />
    );
  }
  if (props.template.renderEngine === "elegan-grey" && props.template.experienceMode !== "3d-world") {
    return (
      <EleganGrey
        template={props.template}
        data={props.data}
        studioConfig={props.studioConfig}
        mode={props.mode}
        personalizedGuest={props.personalizedGuest}
        onlyRsvp={props.onlyRsvp}
        contained={props.contained}
        openingResetKey={props.openingResetKey}
        motionReplayKey={props.motionReplayKey}
      />
    );
  }
  return <ClassicInvitationRenderer {...props} />;
}

function ClassicInvitationRenderer({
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
  force2dFallback = false,
}: InvitationRendererProps) {
  const [manual2dFallback, setManual2dFallback] = useState(Boolean(force2dFallback));
  const [opened, setOpened] = useState(onlyRsvp);
  const [musicStarted, setMusicStarted] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("hero");
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [slideshowPlaying, setSlideshowPlaying] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);

  const osReduced = useReducedMotion();
  const motionProfile = useMemo(
    () => resolveEffectiveMotionProfile(template, studioConfig, Boolean(osReduced)),
    [template, studioConfig, osReduced]
  );
  const motionTuning = useMemo(
    () =>
      resolveMotionTuning(
        motionProfile.presetId ?? CATEGORY_DEFAULT_MOTION_PRESET[template.categoryId],
        studioConfig.motionIntensity,
        { reduced: motionProfile.reduced, parallax: studioConfig.enableParallax !== false }
      ),
    [motionProfile.presetId, motionProfile.reduced, template.categoryId, studioConfig.enableParallax, studioConfig.motionIntensity]
  );
  useSmoothScrollLock(!opened);
  useSmoothScrollLock(lightboxIdx !== null);

  // Lightbox keyboard & fullscreen slideshow lifecycle
  useEffect(() => {
    if (lightboxIdx === null || data.media.length === 0) {
      setSlideshowPlaying(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowRight") setLightboxIdx((i) => (i === null ? 0 : (i + 1) % data.media.length));
      if (e.key === "ArrowLeft") setLightboxIdx((i) => (i === null ? 0 : (i - 1 + data.media.length) % data.media.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, data.media.length]);

  useEffect(() => {
    if (!slideshowPlaying || lightboxIdx === null || data.media.length < 2) return;
    const timer = window.setInterval(() => {
      setLightboxIdx((i) => (i === null ? 0 : (i + 1) % data.media.length));
    }, 3200);
    return () => window.clearInterval(timer);
  }, [slideshowPlaying, lightboxIdx, data.media.length]);

  // RSVP form state
  const [guestName, setGuestName] = useState(personalizedGuest?.name ?? "");
  const [phone, setPhone] = useState("");
  const [rsvpStatus, setRsvpStatus] = useState<"ATTENDING" | "NOT_ATTENDING" | "MAYBE">("ATTENDING");
  const [attendingCount, setAttendingCount] = useState("2");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [wishes, setWishes] = useState(data.wishes);

  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setManual2dFallback(Boolean(force2dFallback));
  }, [force2dFallback]);

  useEffect(() => {
    setWishes(data.wishes);
  }, [data.wishes]);

  useEffect(() => {
    if (openingResetKey > 0) {
      setOpened(onlyRsvp);
      setMusicStarted(false);
    }
  }, [openingResetKey, onlyRsvp]);

  const targetDateIso = data.akadDate || data.receptionDate;

  useEffect(() => {
    if (!targetDateIso) return;
    const calc = () => {
      const diff = new Date(targetDateIso).getTime() - Date.now();
      if (diff <= 0) {
        setCountdown({ days: 0, hours: 0, mins: 0, secs: 0 });
        return;
      }
      setCountdown({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        mins: Math.floor((diff / (1000 * 60)) % 60),
        secs: Math.floor((diff / 1000) % 60),
      });
    };
    calc();
    const id = window.setInterval(calc, 1000);
    return () => window.clearInterval(id);
  }, [targetDateIso]);

  // Derived visual tokens combining template base + studio customization + user settings
  const primary = studioConfig.buttonColor || data.settings.primaryColor || template.palette.primary;
  const secondary = studioConfig.secondaryColor || template.palette.secondary;
  const bg = data.settings.backgroundColor || template.palette.background;
  const text = studioConfig.textColor || suggestReadableTextColor(bg);
  const mutedText = hexWithAlpha(text, 0.72);
  const surface = template.palette.surface;
  const buttonText = suggestReadableTextColor(primary);

  const headingFont = resolveFontFamilyCss(
    data.settings.fontHeading || template.typography.headingFont,
    "heading"
  );
  const bodyFont = resolveFontFamilyCss(
    data.settings.fontBody || template.typography.bodyFont,
    "body"
  );
  const scriptFont = resolveFontFamilyCss(
    template.typography.scriptFont || "Great Vibes",
    "heading"
  );
  const openingType = studioConfig.openingStyle || template.openingType;

  const coupleTitle = `${data.partner1FullName} & ${data.partner2FullName}`;
  const shortInitials = `${data.partner1FullName.charAt(0).toUpperCase()} & ${data.partner2FullName.charAt(0).toUpperCase()}`;
  const primaryDateText = formatDateLongId(targetDateIso);
  const activeQuranVerse = useMemo(() => {
    if (studioConfig.musicMode !== "quran") return undefined;
    return (
      getQuranVerseById(studioConfig.quranVerseId) ??
      getQuranVerseByUrl(data.musicUrl)
    );
  }, [studioConfig.musicMode, studioConfig.quranVerseId, data.musicUrl]);
  const effectiveMusicEnabled =
    data.settings.enableMusic && studioConfig.musicMode !== "none";
  const shadowMode = studioConfig.shadowIntensity ?? "balanced";
  const editorialFloatShadow = getEditorialShadowCss(shadowMode, "float");
  const editorialAmbientShadow = getEditorialShadowCss(shadowMode, "ambient");
  const editorialPhotoShadow = getEditorialShadowCss(shadowMode, "photo");
  const isAdventureTemplate = template.collection === "adventure";
  const backdrops = useMemo(
    () =>
      resolveBackdropPhotos({
        custom: studioConfig.backdrops,
        coverImageUrl: data.coverImageUrl,
        galleryUrls: data.media.map((m) => m.url),
        templateHeroPhotoUrl: null,
        heroShowsCover: !HERO_VARIANTS_WITH_OWN_PHOTO.has(template.heroVariant ?? ""),
      }),
    [studioConfig.backdrops, data.coverImageUrl, data.media, template.heroPhotoUrl, template.heroVariant]
  );
  const storyItems = useMemo(
    () =>
      (data.loveStory || "")
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean),
    [data.loveStory]
  );

  // Visible navigation IDs
  const visibleNavIds = useMemo(() => {
    const ids = new Set<string>(["hero", "couple", "events"]);
    if (data.settings.showGallery && data.media.length > 0) ids.add("gallery");
    if (data.settings.showRsvp || data.settings.showGuestbook) ids.add("rsvp");
    if (data.settings.showDigitalGift && (data.bankAccountNo || data.qrisImageUrl)) ids.add("gift");
    return ids;
  }, [data]);

  // Scroll spy (supports both window and contained scroll wrapper)
  useEffect(() => {
    if (!opened) return;
    const rootEl = contained ? containerRef.current : null;
    const sectionIds = ["hero", "couple", "events", "gallery", "rsvp", "gift"];

    const handleScroll = () => {
      const containerTop = rootEl ? rootEl.getBoundingClientRect().top : 0;
      let current = "hero";
      for (const id of sectionIds) {
        const el = containerRef.current?.querySelector(`[data-ea-section="${id}"]`);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top - containerTop <= 180) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    const target = rootEl || window;
    target.addEventListener("scroll", handleScroll, { passive: true });
    return () => target.removeEventListener("scroll", handleScroll);
  }, [opened, contained]);

  const navigateToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const el = containerRef.current?.querySelector(`[data-ea-section="${sectionId}"]`);
    if (el && !(smoothScrollTo(el as HTMLElement))) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  async function handleSubmitRsvp(e: React.FormEvent) {
    e.preventDefault();
    if (!guestName.trim()) {
      toast.error("Mohon tuliskan nama Anda.");
      return;
    }

    // Strict read-only mode in Demo and Studio Preview: never touch DB
    if (mode !== "live") {
      const fakeWish = {
        id: `demo-rsvp-${Date.now()}`,
        guestName: guestName.trim(),
        status: rsvpStatus,
        message: message.trim() || null,
        submittedAt: new Date().toISOString(),
      };
      setWishes((prev) => [fakeWish, ...prev]);
      setSubmitted(true);
      toast.success(
        mode === "demo"
          ? "Simulasi Demo RSVP berhasil (tidak tersimpan ke database)."
          : "Preview RSVP berhasil disimulasikan."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/invitations/${data.slug}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestToken: personalizedGuest?.token,
          guestName,
          phone,
          status: rsvpStatus,
          attendingCount: Number(attendingCount) || 1,
          message,
        }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Gagal mengirim RSVP.");
      setSubmitted(true);
      setWishes((prev) => [resData.rsvp, ...prev]);
      toast.success("Terima kasih! Konfirmasi kehadiran & ucapan Anda telah tersimpan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim RSVP.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyAccount() {
    if (!data.bankAccountNo) return;
    const digits = data.bankAccountNo.replace(/\D/g, "");
    const value = digits.length >= 5 ? digits : data.bankAccountNo;
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      // Fallback for non-HTTPS LAN previews and older in-app browsers (WhatsApp/Instagram).
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
    }
    if (!ok) {
      toast.error(`Gagal menyalin otomatis. Nomor rekening: ${data.bankAccountNo}`);
      return;
    }
    setCopiedBank(true);
    toast.success("Nomor rekening disalin!");
    window.setTimeout(() => setCopiedBank(false), 2200);
  }

  const orderedSections: StudioSectionKey[] =
    studioConfig.sectionOrder.length > 0 ? studioConfig.sectionOrder : DEFAULT_SECTION_ORDER;
  // One calm photo section mid-page: the countdown when shown, otherwise the events.
  const middleBackdropKey: StudioSectionKey =
    data.settings.showCountdown && targetDateIso && orderedSections.includes("countdown") ? "countdown" : "events";

  const isCompactMobile = viewportHint === "mobile" || viewportHint === "tablet";

  const is3DExperienceActive =
    !onlyRsvp &&
    !manual2dFallback &&
    template.experienceMode === "3d-world" &&
    (studioConfig.experience3d?.enabled ?? true);

  if (is3DExperienceActive) {
    return (
      <MansionExperienceBoundary
        template={template}
        data={data}
        studioConfig={studioConfig}
        personalizedGuest={personalizedGuest}
        mode={mode === "studio-preview" ? "preview" : mode}
        contained={contained}
        onRequest2dFallback={() => {
          setManual2dFallback(true);
          setOpened(true);
        }}
      />
    );
  }

  return (
    <MotionScope
      value={{
        ready: opened,
        reduced: motionTuning.reduced,
        depth: motionTuning.depth,
        revealY: motionTuning.revealY,
        stagger: motionTuning.stagger,
        duration: motionTuning.duration,
        ease: motionTuning.ease,
        scrollerRef: contained ? containerRef : undefined,
      }}
    >
    <div
      ref={containerRef}
      className={`relative w-full overflow-x-clip ${
        isAdventureTemplate ? "ea-paper-grain" : isColorDark(bg) ? "" : "ea-paper-texture"
      } ${
        contained ? "h-full overflow-y-auto rounded-2xl" : "min-h-screen"
      }`}
      style={{
        backgroundColor: bg,
        color: text,
        fontFamily: bodyFont,
      }}
    >
      {manual2dFallback &&
        !force2dFallback &&
        !onlyRsvp &&
        template.experienceMode === "3d-world" &&
        (studioConfig.experience3d?.enabled ?? true) && (
          <div className="sticky top-2 z-30 flex justify-center px-3 pt-2 pointer-events-none">
            <button
              type="button"
              onClick={() => setManual2dFallback(false)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/60 bg-[#FFFDF9]/95 px-4 py-1.5 text-xs font-semibold text-[#8E6A2C] shadow-md backdrop-blur-md hover:bg-[#FAF3E4] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Masuk Dunia 3D Mansion
            </button>
          </div>
        )}
      <SmoothScroll enabled={!contained && !onlyRsvp && studioConfig.smoothScroll !== false} />
      {opened && !contained && studioConfig.cursorGlow !== false && (
        <CursorGlow color={primary} dark={isColorDark(bg)} className="z-[5]" />
      )}
      {/* Opening Screen */}
      {!opened && (
        <MotionScope value={{ ready: true }}>
        <InvitationOpeningScreen
          template={template}
          openingType={openingType}
          studioConfig={studioConfig}
          headline={data.headline || "The Wedding Of"}
          coupleNames={coupleTitle}
          dateText={primaryDateText}
          coverImageUrl={data.coverImageUrl}
          guestName={personalizedGuest?.name}
          musicEnabled={effectiveMusicEnabled}
          musicTitle={data.musicTitle}
          textAnimation={motionProfile.heroTextAnimation}
          reducedMotion={motionProfile.reduced}
          contained={contained}
          onOpen={(withMusic) => {
            setOpened(true);
            if (
              withMusic &&
              effectiveMusicEnabled &&
              studioConfig.musicAutoplayAfterOpen !== false
            ) {
              setMusicStarted(true);
            }
          }}
        />
        </MotionScope>
      )}

      {/* Ambient Atmospheric Effects */}
      {opened && (
        <AmbientParticles
          effect={template.ambientEffect}
          color={primary}
          contained={contained}
        />
      )}

      {/* Navigation: Desktop top pill + Mobile Android bottom bar */}
      {opened && !onlyRsvp && (
        <InvitationNavbar
          activeSection={activeSection}
          onNavigate={navigateToSection}
          navVariant={template.navVariant}
          primaryColor={primary}
          surfaceColor={surface}
          textColor={text}
          coupleShortTitle={shortInitials}
          visibleIds={visibleNavIds}
          contained={contained}
          forceMobileBar={isCompactMobile}
        />
      )}

      {/* Demo Read-Only Watermark */}
      {opened && mode === "demo" && (
        <div className="mx-auto mt-3 flex max-w-xl items-center justify-center px-4 relative z-10">
          <div
            className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-[11px] font-medium shadow-xs"
            style={{
              backgroundColor: hexWithAlpha(surface, 0.9),
              color: primary,
              border: `1px solid ${hexWithAlpha(primary, 0.3)}`,
            }}
          >
            <Sparkles className="h-3 w-3" />
            <span>
              Live Demo <strong>{template.name}</strong> ({template.categoryLabel}) — Mode Baca Saja
            </span>
          </div>
        </div>
      )}

      {/* Dynamic Section Pipeline */}
      <main
        key={`${template.code}-${motionReplayKey}`}
        className={`relative z-10 ${opened ? "opacity-100" : "opacity-0"} transition-opacity duration-500 ${isCompactMobile || !contained ? "pb-24 lg:pb-12" : "pb-20"}`}
      >
        {onlyRsvp && (
          <div className="pt-8 text-center px-4">
            <p className="text-xs uppercase tracking-widest" style={{ color: primary }}>
              {data.headline || "The Wedding Of"}
            </p>
            <h1 className="mt-1 text-3xl font-semibold" style={{ fontFamily: headingFont }}>
              {coupleTitle}
            </h1>
          </div>
        )}

        {orderedSections.map((sectionKey) => {
          if (onlyRsvp && sectionKey !== "rsvp" && sectionKey !== "guestbook") {
            return null;
          }

          // 1. HERO + INTERACTIVE EXPERIENCE
          if (sectionKey === "hero") {
            return (
              <HeroShell key="hero">
                <section className="relative isolate overflow-hidden px-4 pt-10 pb-14 sm:px-6 sm:py-16 [&>*:not([aria-hidden])]:relative [&>*:not([aria-hidden])]:z-[1]">
                  {!HERO_VARIANTS_WITH_OWN_PHOTO.has(template.heroVariant ?? "") && (
                    <SectionBackdrop
                      src={backdrops.hero?.url}
                      bg={bg}
                      text={text}
                      accent={primary}
                      dim={backdrops.hero?.dim ?? studioConfig.overlayOpacity}
                      focus={backdrops.hero?.focus}
                      minVeil={0.7}
                      priority
                    />
                  )}
                  {template.heroVariant === "fullbleed-cinema" ? (
                    <div
                      className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl min-h-[430px] sm:min-h-[500px] flex flex-col justify-end p-6 sm:p-12"
                      style={{
                        border: `1px solid ${hexWithAlpha(primary, 0.32)}`,
                        boxShadow: editorialFloatShadow,
                      }}
                    >
                      {data.coverImageUrl && (
                        <ParallaxImage
                          src={data.coverImageUrl}
                          alt={coupleTitle}
                          className="!absolute inset-0"
                          sizes="(min-width: 1024px) 1024px, 100vw"
                          priority
                          reveal
                        />
                      )}
                      <div
                        className="absolute inset-0"
                        style={{
                          background: `linear-gradient(180deg, ${hexWithAlpha(bg, 0.25)} 0%, ${hexWithAlpha(bg, Math.min(0.95, studioConfig.overlayOpacity + 0.35))} 88%)`,
                        }}
                      />
                      <div className="relative z-10 text-center sm:text-left max-w-2xl">
                        <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: primary }}>
                          {data.headline || "The Wedding Of"}
                        </p>
                        <AnimatedHeading
                          text={coupleTitle}
                          mode={motionProfile.heroTextAnimation}
                          reduced={motionProfile.reduced}
                          as="h1"
                          className="mt-2 text-4xl sm:text-6xl font-semibold leading-tight"
                          style={{ fontFamily: headingFont }}
                        />
                        {primaryDateText && (
                          <p className="mt-3 text-sm sm:text-base opacity-90">{primaryDateText}</p>
                        )}
                      </div>
                    </div>
                  ) : template.heroVariant === "split-editorial" ? (
                    <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[1.05fr_1fr] items-center">
                      <div className={studioConfig.heroAlignment === "left" ? "text-left" : "text-center md:text-left"}>
                        <p className="text-xs font-semibold uppercase tracking-[0.26em]" style={{ color: primary }}>
                          {data.headline || "The Wedding Of"}
                        </p>
                        <h1 className="mt-3 text-4xl sm:text-6xl font-semibold leading-[1.06]" style={{ fontFamily: headingFont }}>
                          {data.partner1FullName}
                          <span className="block italic text-2xl sm:text-4xl my-1" style={{ color: primary }}>
                            &amp;
                          </span>
                          {data.partner2FullName}
                        </h1>
                        <SectionDivider
                          pack={template.ornamentPack}
                          color={primary}
                          secondaryColor={secondary}
                          level={studioConfig.decorationStyle}
                          className="!justify-start !mx-0 my-3"
                        />
                        {primaryDateText && (
                          <p className="text-sm sm:text-base opacity-85">{primaryDateText}</p>
                        )}
                        {data.akadVenue && (
                          <p className="mt-1 text-xs sm:text-sm" style={{ color: mutedText }}>
                            {data.akadVenue}
                          </p>
                        )}
                      </div>

                      <div
                        className="relative aspect-[4/5] max-w-md mx-auto w-full overflow-hidden rounded-t-full rounded-b-3xl border shadow-xl"
                        style={{ borderColor: hexWithAlpha(primary, 0.4) }}
                      >
                        {data.coverImageUrl ? (
                          (
                            <ParallaxImage src={data.coverImageUrl} alt={coupleTitle} className="h-full w-full" sizes="(min-width: 768px) 448px, 90vw" priority />
                          )
                        ) : (
                          <div className="flex h-full items-center justify-center text-4xl" style={{ fontFamily: headingFont }}>
                            {shortInitials}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : template.heroVariant === "palace-gate" ? (
                    <div
                      className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl px-5 py-12 sm:px-12 sm:py-16 text-center shadow-2xl border-2"
                      style={{
                        backgroundColor: hexWithAlpha(surface, 0.92),
                        borderColor: hexWithAlpha(primary, 0.55),
                      }}
                    >
                      <CornerOrnament
                        pack={template.ornamentPack}
                        color={primary}
                        secondaryColor={secondary}
                        level={studioConfig.decorationStyle}
                        position="top-left"
                        className="absolute top-2 left-2"
                      />
                      <CornerOrnament
                        pack={template.ornamentPack}
                        color={primary}
                        secondaryColor={secondary}
                        level={studioConfig.decorationStyle}
                        position="top-right"
                        className="absolute top-2 right-2"
                      />
                      <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: primary }}>
                        {data.headline || "Royal Palace Celebration"}
                      </p>
                      <h1 className="mt-3 text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                        {coupleTitle}
                      </h1>
                      {data.coverImageUrl && (
                        <div
                          className="mx-auto mt-6 h-60 w-48 sm:h-72 sm:w-60 overflow-hidden rounded-t-full border-2 shadow-lg"
                          style={{ borderColor: hexWithAlpha(primary, 0.65) }}
                        >
                          <ParallaxImage src={data.coverImageUrl!} alt={coupleTitle} className="h-full w-full" sizes="(min-width: 768px) 560px, 92vw" priority />
                        </div>
                      )}
                      {primaryDateText && <p className="mt-5 text-sm sm:text-base opacity-85">{primaryDateText}</p>}
                      {personalizedGuest && (
                        <div className="mx-auto mt-4 inline-block rounded-full px-4 py-1.5 text-xs font-medium" style={{ backgroundColor: hexWithAlpha(primary, 0.14), color: primary }}>
                          {studioConfig.guestGreetingPrefix}: <strong>{personalizedGuest.name}</strong>
                        </div>
                      )}
                    </div>
                  ) : template.heroVariant === "museum-frame" ? (
                    <div
                      className="mx-auto max-w-4xl rounded-3xl border-2 p-6 sm:p-10 shadow-xl"
                      style={{ backgroundColor: surface, borderColor: hexWithAlpha(primary, 0.45) }}
                    >
                      <div className="grid items-center gap-8 md:grid-cols-[0.95fr_1.05fr]">
                        <div className="border-4 p-2.5 shadow-inner" style={{ borderColor: hexWithAlpha(primary, 0.55) }}>
                          {data.coverImageUrl ? (
                            <ParallaxImage src={data.coverImageUrl!} alt={coupleTitle} className="aspect-[3/4] w-full" sizes="(min-width: 768px) 560px, 92vw" priority />
                          ) : (
                            <div className="flex aspect-[3/4] items-center justify-center text-4xl" style={{ fontFamily: headingFont }}>
                              {shortInitials}
                            </div>
                          )}
                        </div>
                        <div className="text-left">
                          <p className="text-xs font-semibold uppercase tracking-[0.26em]" style={{ color: primary }}>
                            {data.headline || "Curated Love Exhibition"}
                          </p>
                          <h1 className="mt-2 text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                            {coupleTitle}
                          </h1>
                          <SectionDivider
                            pack={template.ornamentPack}
                            color={primary}
                            secondaryColor={secondary}
                            level={studioConfig.decorationStyle}
                            className="!justify-start !mx-0 my-3"
                          />
                          {primaryDateText && <p className="text-sm sm:text-base opacity-85">{primaryDateText}</p>}
                          {data.akadVenue && <p className="mt-1 text-xs sm:text-sm" style={{ color: mutedText }}>{data.akadVenue}</p>}
                        </div>
                      </div>
                    </div>
                  ) : template.heroVariant === "postcard-stamp" ? (
                    <div
                      className="relative mx-auto max-w-3xl rounded-3xl border-2 border-dashed p-6 sm:p-10 shadow-lg"
                      style={{ backgroundColor: hexWithAlpha(surface, 0.94), borderColor: hexWithAlpha(primary, 0.55) }}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="text-left">
                          <p className="text-xs font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
                            {data.headline || "Airmail Wedding Postcard"}
                          </p>
                          <h1 className="mt-2 text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                            {coupleTitle}
                          </h1>
                        </div>
                        <div
                          className="hidden sm:flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded border-2 border-dotted text-[10px] font-bold"
                          style={{ borderColor: primary, color: primary }}
                        >
                          <span>LOVE</span>
                          <span>POST</span>
                        </div>
                      </div>
                      {data.coverImageUrl && (
                        <div className="mt-6 overflow-hidden rounded-2xl border" style={{ borderColor: hexWithAlpha(primary, 0.35) }}>
                          <ParallaxImage src={data.coverImageUrl!} alt={coupleTitle} className="h-64 w-full" sizes="(min-width: 768px) 560px, 92vw" priority />
                        </div>
                      )}
                      {primaryDateText && <p className="mt-4 text-sm font-medium opacity-85">{primaryDateText}</p>}
                    </div>
                  ) : template.heroVariant === "floating-island" ? (
                    <div
                      className="relative mx-auto max-w-3xl rounded-[2rem] border p-6 sm:p-12 text-center shadow-2xl backdrop-blur-md"
                      style={{
                        backgroundColor: hexWithAlpha(surface, 0.86),
                        borderColor: hexWithAlpha(primary, 0.42),
                      }}
                    >
                      {data.coverImageUrl && (
                        <div className="mx-auto mb-6 h-52 w-52 sm:h-64 sm:w-64 overflow-hidden rounded-full border-4 shadow-xl" style={{ borderColor: hexWithAlpha(primary, 0.5) }}>
                          <ParallaxImage src={data.coverImageUrl!} alt={coupleTitle} className="h-full w-full" sizes="(min-width: 768px) 560px, 92vw" priority />
                        </div>
                      )}
                      <p className="text-xs font-semibold uppercase tracking-[0.26em]" style={{ color: primary }}>
                        {data.headline || "Celestial Celebration"}
                      </p>
                      <h1 className="mt-2 text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                        {coupleTitle}
                      </h1>
                      {primaryDateText && <p className="mt-3 text-sm sm:text-base opacity-85">{primaryDateText}</p>}
                    </div>
                  ) : template.heroVariant === "cinematic-landscape" ? (
                    <div
                      className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl min-h-[450px] sm:min-h-[540px] flex flex-col justify-end p-6 sm:p-12"
                      style={{
                        backgroundColor: surface,
                        boxShadow: editorialFloatShadow,
                        border: `1px solid ${hexWithAlpha(primary, 0.22)}`,
                      }}
                    >
                      {(data.coverImageUrl || template.heroPhotoUrl) &&
                        ((
                          <ParallaxImage
                            src={(data.coverImageUrl || template.heroPhotoUrl)!}
                            alt={coupleTitle}
                            className="!absolute inset-0"
                            sizes="(min-width: 1024px) 1024px, 100vw"
                            priority
                            reveal
                          />
                        ))}
                      <div
                        className="absolute inset-0"
                        style={{
                          background: `linear-gradient(180deg, ${hexWithAlpha("#0D1512", 0.14)} 0%, ${hexWithAlpha(bg, 0.42)} 54%, ${hexWithAlpha(bg, 0.96)} 100%)`,
                        }}
                      />
                      <div className="relative z-10 max-w-2xl">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.28em]" style={{ color: primary }}>
                          {template.destinationMeta?.region || data.headline || "A Journey of Two Hearts"}
                        </p>
                        <AnimatedHeading
                          as="h1"
                                    text={coupleTitle}
                          mode={motionProfile.heroTextAnimation}
                          reduced={motionProfile.reduced}
                          className="mt-2 text-3xl sm:text-5xl lg:text-6xl font-semibold leading-tight"
                          style={{ fontFamily: headingFont }}
                        />
                        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs sm:text-sm opacity-90">
                          {primaryDateText && <span>{primaryDateText}</span>}
                          {template.destinationMeta?.elevationOrFeature && (
                            <span className="opacity-70">• {template.destinationMeta.elevationOrFeature}</span>
                          )}
                        </div>
                        {personalizedGuest && (
                          <div
                            className="mt-5 inline-block rounded-full px-4 py-1.5 text-xs font-medium backdrop-blur-sm"
                            style={{ backgroundColor: hexWithAlpha(surface, 0.85), color: text, boxShadow: editorialAmbientShadow }}
                          >
                            {studioConfig.guestGreetingPrefix}: <strong>{personalizedGuest.name}</strong>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : template.heroVariant === "floating-photo-editorial" ? (
                    <div className="relative mx-auto max-w-4xl pt-2 pb-4">
                      <div
                        className="overflow-hidden rounded-3xl aspect-[16/10] sm:aspect-[16/9]"
                        style={{ boxShadow: editorialPhotoShadow, border: `1px solid ${hexWithAlpha(primary, 0.2)}` }}
                      >
                        {(data.coverImageUrl || template.heroPhotoUrl) && (
                          <ParallaxImage src={(data.coverImageUrl || template.heroPhotoUrl)!} alt={coupleTitle} className="h-full w-full" sizes="(min-width: 768px) 560px, 92vw" priority />
                        )}
                      </div>
                      <div
                        className="relative mx-4 sm:mx-14 -mt-14 sm:-mt-20 rounded-3xl px-6 py-8 sm:px-10 sm:py-10 text-center backdrop-blur-md"
                        style={{
                          backgroundColor: hexWithAlpha(surface, 0.94),
                          boxShadow: editorialFloatShadow,
                          border: `1px solid ${hexWithAlpha(primary, 0.22)}`,
                        }}
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-[0.26em]" style={{ color: primary }}>
                          {template.destinationMeta?.coordinates || data.headline || "The Wedding Of"}
                        </p>
                        <h1 className="mt-2 text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                          {coupleTitle}
                        </h1>
                        {primaryDateText && <p className="mt-2.5 text-sm sm:text-base opacity-85">{primaryDateText}</p>}
                        {personalizedGuest && (
                          <div className="mx-auto mt-4 inline-block rounded-full px-4 py-1.5 text-xs font-medium" style={{ backgroundColor: hexWithAlpha(primary, 0.1), color: primary }}>
                            {studioConfig.guestGreetingPrefix}: <strong>{personalizedGuest.name}</strong>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : template.heroVariant === "magazine-cover" ? (
                    <div
                      className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl min-h-[480px] sm:min-h-[560px] flex flex-col justify-between p-6 sm:p-10"
                      style={{
                        backgroundColor: surface,
                        boxShadow: editorialFloatShadow,
                        border: `1px solid ${hexWithAlpha(primary, 0.24)}`,
                      }}
                    >
                      {(data.coverImageUrl || template.heroPhotoUrl) && (
                        <ParallaxImage src={(data.coverImageUrl || template.heroPhotoUrl)!} alt={coupleTitle} className="!absolute inset-0" sizes="(min-width: 768px) 560px, 92vw" priority reveal />
                      )}
                      <div
                        className="absolute inset-0"
                        style={{
                          background: `linear-gradient(180deg, ${hexWithAlpha(bg, 0.55)} 0%, ${hexWithAlpha(bg, 0.18)} 42%, ${hexWithAlpha(bg, 0.95)} 100%)`,
                        }}
                      />
                      <div className="relative z-10 flex items-center justify-between border-b pb-3 text-[11px] font-semibold uppercase tracking-[0.26em]" style={{ borderColor: hexWithAlpha(primary, 0.35), color: text }}>
                        <span>EVERAFTER EDITORIAL</span>
                        <span>{template.destinationMeta?.region?.split(",")[0] || "Special Edition"}</span>
                      </div>
                      <div className="relative z-10 pt-24">
                        <p className="text-xs font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
                          {data.headline || "A Celebration Of Love"}
                        </p>
                        <h1 className="mt-2 text-4xl sm:text-6xl font-semibold leading-none" style={{ fontFamily: headingFont }}>
                          {coupleTitle}
                        </h1>
                        {primaryDateText && <p className="mt-3 text-sm sm:text-base opacity-90">{primaryDateText}</p>}
                      </div>
                    </div>
                  ) : template.heroVariant === "travel-journal" ? (
                    <div
                      className="mx-auto max-w-4xl rounded-3xl p-6 sm:p-10"
                      style={{
                        backgroundColor: surface,
                        boxShadow: editorialFloatShadow,
                        border: `1px solid ${hexWithAlpha(primary, 0.2)}`,
                      }}
                    >
                      <div className="grid gap-8 md:grid-cols-[1.05fr_1fr] items-center">
                        <div className="rounded-2xl p-2.5" style={{ backgroundColor: bg, boxShadow: editorialPhotoShadow }}>
                          {(data.coverImageUrl || template.heroPhotoUrl) && (
                            <ParallaxImage src={(data.coverImageUrl || template.heroPhotoUrl)!} alt={coupleTitle} className="aspect-[4/3] w-full rounded-xl" sizes="(min-width: 768px) 560px, 92vw" priority />
                          )}
                          <div className="mt-2 flex items-center justify-between px-1 text-[10px] opacity-70">
                            <span>{template.destinationMeta?.elevationOrFeature || template.name}</span>
                            <span>{template.destinationMeta?.coordinates || ""}</span>
                          </div>
                        </div>
                        <div className="text-left">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.26em]" style={{ color: primary }}>
                            {data.headline || "Field Journal"}
                          </p>
                          <h1 className="mt-2 text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                            {coupleTitle}
                          </h1>
                          {template.destinationMeta?.narrativeQuote && (
                            <p className="mt-3 text-sm italic leading-relaxed opacity-80">
                              &ldquo;{template.destinationMeta.narrativeQuote}&rdquo;
                            </p>
                          )}
                          {primaryDateText && <p className="mt-4 text-xs sm:text-sm font-medium">{primaryDateText}</p>}
                        </div>
                      </div>
                    </div>
                  ) : template.heroVariant === "layered-collage" ? (
                    <div className="relative mx-auto max-w-4xl py-4">
                      <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr] items-center">
                        <div
                          className="overflow-hidden rounded-3xl aspect-[16/11]"
                          style={{ boxShadow: editorialPhotoShadow, border: `1px solid ${hexWithAlpha(primary, 0.2)}` }}
                        >
                          {(data.coverImageUrl || template.heroPhotoUrl) && (
                            <ParallaxImage src={(data.coverImageUrl || template.heroPhotoUrl)!} alt={coupleTitle} className="h-full w-full" sizes="(min-width: 768px) 560px, 92vw" priority />
                          )}
                        </div>
                        <div
                          className="md:-ml-16 relative z-10 rounded-3xl p-6 sm:p-8 text-left backdrop-blur-md"
                          style={{
                            backgroundColor: hexWithAlpha(surface, 0.96),
                            boxShadow: editorialFloatShadow,
                            border: `1px solid ${hexWithAlpha(primary, 0.22)}`,
                          }}
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
                            {template.destinationMeta?.region || data.headline || "The Wedding Of"}
                          </p>
                          <h1 className="mt-2 text-3xl sm:text-4xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                            {coupleTitle}
                          </h1>
                          <SectionDivider pack={template.ornamentPack} color={primary} secondaryColor={secondary} level="balanced" className="!justify-start !mx-0 my-3" />
                          {primaryDateText && <p className="text-sm opacity-85">{primaryDateText}</p>}
                        </div>
                      </div>
                    </div>
                  ) : template.heroVariant === "vertical-editorial" ? (
                    <div
                      className="mx-auto max-w-4xl rounded-3xl p-6 sm:p-10"
                      style={{
                        backgroundColor: surface,
                        boxShadow: editorialAmbientShadow,
                        border: `1px solid ${hexWithAlpha(primary, 0.2)}`,
                      }}
                    >
                      <div className="grid gap-8 md:grid-cols-[0.9fr_1.1fr] items-center">
                        <div className="text-left order-2 md:order-1">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.26em]" style={{ color: primary }}>
                            {template.destinationMeta?.elevationOrFeature || data.headline || "The Wedding Of"}
                          </p>
                          <h1 className="mt-2 text-3xl sm:text-5xl font-semibold leading-tight" style={{ fontFamily: headingFont }}>
                            {coupleTitle}
                          </h1>
                          <p className="mt-3 text-sm leading-relaxed opacity-80">
                            {template.destinationMeta?.narrativeQuote || studioConfig.greetingBody}
                          </p>
                          {primaryDateText && <p className="mt-4 text-xs sm:text-sm font-semibold">{primaryDateText}</p>}
                        </div>
                        <div
                          className="order-1 md:order-2 overflow-hidden rounded-t-full rounded-b-3xl aspect-[4/5]"
                          style={{ boxShadow: editorialPhotoShadow, border: `1px solid ${hexWithAlpha(primary, 0.28)}` }}
                        >
                          {(data.coverImageUrl || template.heroPhotoUrl) && (
                            <ParallaxImage src={(data.coverImageUrl || template.heroPhotoUrl)!} alt={coupleTitle} className="h-full w-full" sizes="(min-width: 768px) 560px, 92vw" priority />
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Centered Arch / Monogram Crest / Glass Floating / Coastal Horizon */
                    <div
                      className="relative mx-auto max-w-3xl overflow-hidden rounded-3xl px-5 py-12 sm:px-10 sm:py-16 text-center shadow-xl"
                      style={{
                        backgroundColor: hexWithAlpha(surface, 0.85),
                        border: `1px solid ${hexWithAlpha(primary, 0.3)}`,
                      }}
                    >
                      <CornerOrnament
                        pack={template.ornamentPack}
                        color={primary}
                        secondaryColor={secondary}
                        level={studioConfig.decorationStyle}
                        position="top-left"
                        className="absolute top-2 left-2"
                      />
                      <CornerOrnament
                        pack={template.ornamentPack}
                        color={primary}
                        secondaryColor={secondary}
                        level={studioConfig.decorationStyle}
                        position="top-right"
                        className="absolute top-2 right-2"
                      />

                      {data.coverImageUrl && (
                        <div
                          className="mx-auto mb-6 h-56 w-44 sm:h-72 sm:w-56 overflow-hidden rounded-t-full rounded-b-2xl border-2 shadow-lg"
                          style={{ borderColor: hexWithAlpha(primary, 0.5) }}
                        >
                          {(
                            <ParallaxImage src={data.coverImageUrl} alt={coupleTitle} className="h-full w-full" sizes="224px" priority />
                          )}
                        </div>
                      )}

                      <p className="text-xs font-semibold uppercase tracking-[0.26em]" style={{ color: primary }}>
                        {data.headline || "The Wedding Of"}
                      </p>
                      <AnimatedHeading
                          as="h1"
                                text={coupleTitle}
                        mode={motionProfile.heroTextAnimation}
                        reduced={motionProfile.reduced}
                        className="mt-2 text-3xl sm:text-5xl font-semibold leading-tight"
                        style={{ fontFamily: headingFont }}
                      />
                      {primaryDateText && (
                        <p className="mt-3 text-sm sm:text-base opacity-85">{primaryDateText}</p>
                      )}
                      {personalizedGuest && (
                        <div
                          className="mx-auto mt-5 inline-block rounded-full px-4 py-1.5 text-xs font-medium"
                          style={{
                            backgroundColor: hexWithAlpha(primary, 0.14),
                            color: primary,
                          }}
                        >
                          {studioConfig.guestGreetingPrefix}: <strong>{personalizedGuest.name}</strong>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* Interactive Experience right below Hero */}
                <DynamicInteractiveExperience
                  mode={template.interactiveMode}
                  template={template}
                  data={data}
                  studioConfig={studioConfig}
                  onNavigateSection={navigateToSection}
                />
              </HeroShell>
            );
          }

          // 2. SALAM PEMBUKA
          if (sectionKey === "greeting") {
            return (
              <MotionSection
                key="greeting"
                reveal={motionProfile.sectionRevealMap.greeting}
                profile={motionProfile}
                className="mx-auto max-w-3xl px-4 py-10 text-center"
              >
                <GentleFloatingElement disabled={motionProfile.reduced}>
                  <SectionDivider
                    pack={template.ornamentPack}
                    color={primary}
                    secondaryColor={secondary}
                    level={studioConfig.decorationStyle}
                  />
                </GentleFloatingElement>
                <AnimatedHeading
                  text={studioConfig.greetingTitle}
                  mode="line-reveal"
                  reduced={motionProfile.reduced}
                  as="h2"
                  className="mt-4 text-xl sm:text-2xl font-semibold"
                  style={{ fontFamily: headingFont, color: primary }}
                />
                <p className="mt-3 text-sm sm:text-base leading-relaxed opacity-85">
                  {studioConfig.greetingBody}
                </p>
                {activeQuranVerse && (
                  <div
                    className="mt-6 rounded-3xl border p-5 sm:p-6 text-center"
                    style={{
                      backgroundColor: surface,
                      borderColor: hexWithAlpha(primary, 0.3),
                      boxShadow: editorialAmbientShadow,
                    }}
                  >
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: primary }}>
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>{activeQuranVerse.surahName} • {activeQuranVerse.qariName}</span>
                    </div>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="mt-4 text-xl sm:text-2xl leading-loose font-medium"
                    >
                      {activeQuranVerse.arabicText}
                    </p>
                    <p className="mt-3 text-xs sm:text-sm italic leading-relaxed opacity-85">
                      &ldquo;{activeQuranVerse.indonesianTranslation}&rdquo;
                    </p>
                  </div>
                )}
              </MotionSection>
            );
          }

          // 3. PROFIL PASANGAN
          if (sectionKey === "couple") {
            const partners = [
              {
                name: data.partner1FullName,
                parents: data.partner1Parents,
                photo: data.partner1PhotoUrl,
                role: "Mempelai Pertama",
              },
              {
                name: data.partner2FullName,
                parents: data.partner2Parents,
                photo: data.partner2PhotoUrl,
                role: "Mempelai Kedua",
              },
            ];
            const isEditorialAsym = template.coupleVariant === "editorial-asymmetric";
            const isOverlapping = template.coupleVariant === "overlapping-cards";
            const isFilmPortrait = template.coupleVariant === "film-portraits";

            return (
              <MotionSection
                key="couple"
                data-ea-section="couple"
                reveal={motionProfile.sectionRevealMap.couple}
                profile={motionProfile}
                className="mx-auto max-w-4xl px-4 py-12"
              >
                <div className="text-center mb-10">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
                    Mempelai Berbahagia
                  </p>
                  <AnimatedHeading
                    text="Profil Pasangan"
                    mode={motionProfile.heroTextAnimation === "letter-reveal" ? "word-stagger" : "line-reveal"}
                    reduced={motionProfile.reduced}
                    as="h2"
                    className="mt-1.5 text-2xl sm:text-4xl font-semibold"
                    style={{ fontFamily: headingFont }}
                  />
                </div>

                <div className={`grid gap-6 sm:grid-cols-2 ${isOverlapping ? "sm:gap-3 items-center" : ""}`}>
                  {partners.map((p, idx) => (
                    <div
                      key={idx}
                      className={`${
                        isEditorialAsym
                          ? `py-4 px-2 text-center sm:text-left ${idx === 1 ? "sm:mt-10" : ""}`
                          : "rounded-3xl p-6 text-center"
                      } ${isOverlapping && idx === 1 ? "sm:-ml-4 sm:mt-8 relative z-10" : ""}`}
                      style={
                        isEditorialAsym
                          ? { borderTop: `1px solid ${hexWithAlpha(primary, 0.25)}` }
                          : {
                              backgroundColor: surface,
                              border: `1px solid ${hexWithAlpha(primary, 0.22)}`,
                              boxShadow: idx === 1 && isOverlapping ? editorialFloatShadow : editorialAmbientShadow,
                            }
                      }
                    >
                      {p.photo ? (
                        <MaskedImageReveal
                          src={p.photo}
                          alt={p.name}
                          reduced={motionProfile.reduced}
                          delay={idx * 0.14}
                          className={`${isEditorialAsym ? "mb-5 sm:mx-0 mx-auto" : "mx-auto mb-4"} ${
                            isFilmPortrait
                              ? "h-52 w-40 rounded-xl"
                              : template.coupleVariant === "side-by-side-arch"
                                ? "h-44 w-36 rounded-t-full rounded-b-2xl"
                                : "h-36 w-36 rounded-full"
                          } border-2`}
                          style={{
                            borderColor: hexWithAlpha(primary, 0.45),
                            boxShadow: editorialPhotoShadow,
                          }}
                        />
                      ) : (
                        <div
                          className={`${isEditorialAsym ? "mb-4 sm:mx-0 mx-auto" : "mx-auto mb-4"} flex h-36 w-36 items-center justify-center rounded-full border-2 text-3xl font-semibold`}
                          style={{
                            backgroundColor: hexWithAlpha(primary, 0.12),
                            borderColor: hexWithAlpha(primary, 0.45),
                            color: primary,
                            fontFamily: headingFont,
                          }}
                        >
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: primary }}>
                        {p.role}
                      </p>
                      <h3 className="mt-1.5 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
                        {p.name}
                      </h3>
                      {p.parents && (
                        <p className="mt-2 text-xs sm:text-sm leading-relaxed" style={{ color: mutedText }}>
                          {p.parents}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </MotionSection>
            );
          }

          // 4. LOVE STORY (Varied: Editorial / Polaroid / Journal / Cinematic)
          if (sectionKey === "loveStory" && data.settings.showLoveStory && storyItems.length > 0) {
            return (
              <MotionSection
                key="loveStory"
                reveal={motionProfile.sectionRevealMap.loveStory}
                profile={motionProfile}
                className="mx-auto max-w-3xl px-4 py-12"
              >
                <div className="text-center mb-8">
                  <Heart className="mx-auto h-5 w-5 mb-2" style={{ color: primary }} />
                  <AnimatedHeading
                    text="Kisah Cinta Kami"
                    mode="line-reveal"
                    reduced={motionProfile.reduced}
                    as="h2"
                    className="text-2xl sm:text-3xl font-semibold"
                    style={{ fontFamily: headingFont }}
                  />
                </div>
                <div
                  className={
                    motionProfile.storyStyle === "editorial"
                      ? "relative space-y-6 pl-6"
                      : motionProfile.storyStyle === "polaroid"
                        ? "grid gap-5 sm:grid-cols-2"
                        : "space-y-4"
                  }
                >
                  {motionProfile.storyStyle === "editorial" && (
                    <ScrollProgressLine color={text} trackOpacity={0.12} className="absolute left-2 top-2 bottom-2 w-px" />
                  )}
                  {storyItems.map((story, idx) => {
                    const match = story.match(/^([^(—–-]+?)\s*(?:\(([^)]+)\))?\s*[—–-]\s*(.+)$/);
                    const chapterTitle = match?.[1]?.trim() || `Babak #${idx + 1}`;
                    const chapterYear = match?.[2]?.trim() || `0${idx + 1}`;
                    const chapterBody = match?.[3]?.trim() || story;

                    if (motionProfile.storyStyle === "polaroid") {
                      const thumb = data.media[idx % Math.max(data.media.length, 1)]?.url;
                      return (
                        <div
                          key={idx}
                          className={`rounded-2xl p-4 ${idx % 2 === 0 ? "sm:-rotate-1" : "sm:rotate-1"} transition-transform hover:rotate-0`}
                          style={{
                            backgroundColor: surface,
                            border: `1px solid ${hexWithAlpha(primary, 0.2)}`,
                            boxShadow: editorialPhotoShadow,
                          }}
                        >
                          {thumb && (
                            <MaskedImageReveal
                              src={thumb}
                              alt={chapterTitle}
                              reduced={motionProfile.reduced}
                              delay={idx * 0.08}
                              className="mb-3 h-36 w-full rounded-xl"
                            />
                          )}
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: primary }}>
                            {chapterYear} • {chapterTitle}
                          </p>
                          <p className="mt-1.5 text-xs sm:text-sm leading-relaxed opacity-85">{chapterBody}</p>
                        </div>
                      );
                    }

                    if (motionProfile.storyStyle === "editorial") {
                      return (
                        <div key={idx} className="relative pb-2">
                          <span
                            className="absolute -left-[22px] top-1.5 h-3 w-3 rounded-full border-2"
                            style={{ backgroundColor: bg, borderColor: primary }}
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase"
                              style={{ backgroundColor: hexWithAlpha(primary, 0.12), color: primary }}
                            >
                              {chapterYear}
                            </span>
                            <h3 className="text-base font-semibold" style={{ fontFamily: headingFont }}>
                              {chapterTitle}
                            </h3>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed opacity-85">{chapterBody}</p>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={idx}
                        className="rounded-2xl p-5"
                        style={{
                          backgroundColor: surface,
                          border: `1px solid ${hexWithAlpha(primary, 0.2)}`,
                          borderLeft: `3px solid ${primary}`,
                          boxShadow: editorialAmbientShadow,
                        }}
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: primary }}>
                          {chapterYear} — {chapterTitle}
                        </p>
                        <p className="text-sm leading-relaxed opacity-90">{chapterBody}</p>
                      </div>
                    );
                  })}
                </div>
              </MotionSection>
            );
          }

          // 5. COUNTDOWN
          if (sectionKey === "countdown" && data.settings.showCountdown && targetDateIso) {
            return (
              <MotionSection
                key="countdown"
                backdrop={middleBackdropKey === "countdown" ? { src: backdrops.middle?.url, bg, text, accent: primary, dim: backdrops.middle?.dim ?? studioConfig.overlayOpacity, focus: backdrops.middle?.focus } : null}
                reveal={motionProfile.sectionRevealMap.countdown}
                profile={motionProfile}
                className="mx-auto max-w-3xl px-4 py-10 text-center"
              >
                <div
                  className="rounded-3xl p-6 sm:p-8"
                  style={{
                    backgroundColor: hexWithAlpha(surface, 0.92),
                    border: `1px solid ${hexWithAlpha(primary, 0.24)}`,
                    boxShadow: editorialFloatShadow,
                  }}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
                    Menuju Hari Bahagia
                  </p>
                  <h2 className="mt-1 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
                    Hitung Mundur Acara
                  </h2>

                  <div className="mt-5 grid grid-cols-4 gap-2 sm:gap-4 max-w-lg mx-auto">
                    {[
                      { label: "Hari", value: countdown.days },
                      { label: "Jam", value: countdown.hours },
                      { label: "Menit", value: countdown.mins },
                      { label: "Detik", value: countdown.secs },
                    ].map((box) => (
                      <div
                        key={box.label}
                        className="rounded-2xl py-3 px-2"
                        style={{ backgroundColor: hexWithAlpha(primary, 0.1) }}
                      >
                        <AnimatedCountdownDigit
                          value={box.value}
                          color={primary}
                          reduced={motionProfile.reduced}
                        />
                        <p className="text-[11px] uppercase tracking-wider opacity-75">{box.label}</p>
                      </div>
                    ))}
                  </div>

                  <motion.button
                    type="button"
                    whileHover={motionProfile.reduced ? undefined : { y: -1 }}
                    whileTap={motionProfile.reduced ? undefined : { scale: 0.98 }}
                    onClick={() => downloadCalendarIcs(data)}
                    className="ea-btn-editorial mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: primary, color: buttonText }}
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Simpan Tanggal ke Kalender (.ics)
                  </motion.button>
                </div>
              </MotionSection>
            );
          }

          // 6. AKAD, RESEPSI & GOOGLE MAPS
          if (sectionKey === "events") {
            const isOpenEditorial = motionProfile.cardTreatment === "editorial-open";
            return (
              <MotionSection
                key="events"
                backdrop={middleBackdropKey === "events" ? { src: backdrops.middle?.url, bg, text, accent: primary, dim: backdrops.middle?.dim ?? studioConfig.overlayOpacity, focus: backdrops.middle?.focus } : null}
                data-ea-section="events"
                reveal={motionProfile.sectionRevealMap.events}
                profile={motionProfile}
                className="mx-auto max-w-4xl px-4 py-10"
              >
                <div className="text-center mb-8">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
                    Rangkaian Acara
                  </p>
                  <AnimatedHeading
                    text="Waktu & Lokasi Pernikahan"
                    mode="line-reveal"
                    reduced={motionProfile.reduced}
                    as="h2"
                    className="mt-1.5 text-2xl sm:text-4xl font-semibold"
                    style={{ fontFamily: headingFont }}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  {[
                    {
                      title: data.akadTitle || "Akad Nikah",
                      date: formatDateLongId(data.akadDate),
                      dateIso: data.akadDate,
                      time: data.akadTime,
                      venue: data.akadVenue,
                      address: data.akadAddress,
                    },
                    {
                      title: data.receptionTitle || "Resepsi Pernikahan",
                      date: formatDateLongId(data.receptionDate),
                      dateIso: data.receptionDate,
                      time: data.receptionTime,
                      venue: data.receptionVenue,
                      address: data.receptionAddress,
                    },
                  ].map((ev, idx) => (
                    <div
                      key={idx}
                      className={`${
                        isOpenEditorial
                          ? "rounded-2xl p-6 flex flex-col justify-between border-t-2"
                          : "rounded-3xl p-6 flex flex-col justify-between"
                      }`}
                      style={
                        isOpenEditorial
                          ? {
                              backgroundColor: hexWithAlpha(surface, 0.65),
                              borderColor: primary,
                              boxShadow: editorialAmbientShadow,
                            }
                          : {
                              backgroundColor: surface,
                              border: `1px solid ${hexWithAlpha(primary, 0.24)}`,
                              boxShadow: editorialAmbientShadow,
                            }
                      }
                    >
                      <div>
                        <span
                          className="inline-block rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider"
                          style={{ backgroundColor: hexWithAlpha(primary, 0.14), color: primary }}
                        >
                          Acara 0{idx + 1}
                        </span>
                        <h3 className="mt-3 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
                          {ev.title}
                        </h3>
                        <div className="mt-4 space-y-2.5 text-sm">
                          {ev.date && (
                            <p className="flex items-start gap-2.5">
                              <Calendar className="h-4 w-4 mt-0.5 shrink-0" style={{ color: primary }} />
                              <span>{ev.date}</span>
                            </p>
                          )}
                          {ev.time && (
                            <p className="flex items-start gap-2.5">
                              <Clock className="h-4 w-4 mt-0.5 shrink-0" style={{ color: primary }} />
                              <span>{ev.time}</span>
                            </p>
                          )}
                          {(ev.venue || ev.address) && (
                            <div className="flex items-start gap-2.5">
                              <MapPin className="h-4 w-4 mt-0.5 shrink-0" style={{ color: primary }} />
                              <div>
                                {ev.venue && <p className="font-semibold">{ev.venue}</p>}
                                {ev.address && (
                                  <p className="text-xs leading-relaxed mt-0.5" style={{ color: mutedText }}>
                                    {ev.address}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      {(() => {
                        const calUrl = buildGoogleCalendarUrl({
                          title: `${ev.title} — ${coupleTitle}`,
                          dateIso: ev.dateIso,
                          timeText: ev.time,
                          venue: ev.venue,
                          address: ev.address,
                        });
                        const mapsUrl = buildMapsUrl(data.googleMapsUrl, ev.venue, ev.address);
                        if (!calUrl && !mapsUrl) return null;
                        return (
                          <div
                            className="mt-5 grid grid-cols-2 border-t pt-1 text-[11px] font-semibold uppercase tracking-[0.14em]"
                            style={{ borderColor: hexWithAlpha(text, 0.12) }}
                          >
                            {calUrl ? (
                              <a
                                href={calUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] items-center gap-1.5 transition-opacity hover:opacity-70"
                                style={{ color: primary }}
                              >
                                <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                                Kalender
                              </a>
                            ) : (
                              <span />
                            )}
                            {mapsUrl ? (
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] items-center justify-end gap-1.5 transition-opacity hover:opacity-70"
                                style={{ color: primary }}
                              >
                                <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
                                Petunjuk Arah
                              </a>
                            ) : (
                              <span />
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>

                {data.googleMapsUrl && isSafeExternalHttpUrl(data.googleMapsUrl) && (
                  <div className="mt-7 text-center">
                    <motion.a
                      whileHover={motionProfile.reduced ? undefined : { y: -1 }}
                      whileTap={motionProfile.reduced ? undefined : { scale: 0.98 }}
                      href={data.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ea-btn-editorial inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-3 text-xs sm:text-sm font-semibold"
                      style={{ backgroundColor: primary, color: buttonText }}
                    >
                      <MapPin className="h-4 w-4" />
                      Buka Petunjuk Arah Google Maps
                      <ExternalLink className="h-3.5 w-3.5" />
                    </motion.a>
                  </div>
                )}
              </MotionSection>
            );
          }

          // 7. GALERI FOTO + LIGHTBOX SLIDESHOW
          if (sectionKey === "gallery" && data.settings.showGallery && data.media.length > 0) {
            return (
              <MotionSection
                key="gallery"
                data-ea-section="gallery"
                reveal={motionProfile.sectionRevealMap.gallery}
                profile={motionProfile}
                className="mx-auto max-w-4xl px-4 py-10"
              >
                <div className="text-center mb-8">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
                    Momen Terindah
                  </p>
                  <AnimatedHeading
                    text="Galeri Foto"
                    mode="line-reveal"
                    reduced={motionProfile.reduced}
                    as="h2"
                    className="mt-1.5 text-2xl sm:text-4xl font-semibold"
                    style={{ fontFamily: headingFont }}
                  />
                </div>

                <div
                  className={
                    template.galleryVariant === "filmstrip"
                      ? "flex gap-4 overflow-x-auto pb-3 ea-no-scrollbar snap-x"
                      : template.galleryVariant === "masonry"
                        ? "columns-2 sm:columns-3 gap-3 sm:gap-4 space-y-3 sm:space-y-4"
                        : "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4"
                  }
                >
                  {data.media.map((m, idx) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className={`group relative block w-full overflow-hidden border cursor-pointer ${
                        template.galleryVariant === "filmstrip"
                          ? "min-w-[230px] sm:min-w-[270px] aspect-[4/3] rounded-2xl snap-center shrink-0"
                          : template.galleryVariant === "masonry"
                            ? `break-inside-avoid rounded-2xl ${idx % 2 === 0 ? "aspect-[4/5]" : "aspect-[4/3]"}`
                            : template.galleryVariant === "editorial-grid" && idx === 0
                              ? "col-span-2 aspect-[16/10] sm:aspect-[16/9] rounded-2xl"
                              : template.galleryVariant === "polaroid-deck"
                                ? "aspect-[4/5] rounded-xl p-1.5 bg-white"
                                : template.galleryVariant === "arched-showcase"
                                  ? "aspect-[4/5] rounded-t-full rounded-b-2xl"
                                  : "aspect-[4/5] rounded-2xl"
                      }`}
                      style={{
                        borderColor: hexWithAlpha(primary, 0.24),
                        boxShadow: editorialPhotoShadow,
                      }}
                    >
                      <MaskedImageReveal
                        src={m.url}
                        alt={m.caption || `Foto Pernikahan ${idx + 1}`}
                        reduced={motionProfile.reduced}
                        delay={Math.min(idx * 0.06, 0.36)}
                        className="h-full w-full"
                        sizes="(min-width: 768px) 320px, 50vw"
                      />
                      {m.caption && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 text-left opacity-0 group-hover:opacity-100 transition-opacity">
                          <p className="text-xs text-white line-clamp-2">{m.caption}</p>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </MotionSection>
            );
          }

          // 8. RSVP FORM
          if (sectionKey === "rsvp" && data.settings.showRsvp) {
            return (
              <MotionSection
                key="rsvp"
                data-ea-section="rsvp"
                reveal={motionProfile.sectionRevealMap.rsvp}
                profile={motionProfile}
                className="mx-auto max-w-2xl px-4 py-10"
              >
                <div
                  className="rounded-3xl p-6 sm:p-8"
                  style={{
                    backgroundColor: surface,
                    border: `1px solid ${hexWithAlpha(primary, 0.26)}`,
                    boxShadow: editorialFloatShadow,
                  }}
                >
                  <div className="text-center mb-6">
                    <MessageSquareHeart className="mx-auto h-5 w-5 mb-2" style={{ color: primary }} />
                    <AnimatedHeading
                      text="Konfirmasi Kehadiran (RSVP)"
                      mode="line-reveal"
                      reduced={motionProfile.reduced}
                      as="h2"
                      className="text-2xl sm:text-3xl font-semibold"
                      style={{ fontFamily: headingFont }}
                    />
                    <p className="mt-1 text-xs sm:text-sm" style={{ color: mutedText }}>
                      Mohon konfirmasikan kehadiran serta tuliskan doa restu Anda.
                    </p>
                    {mode !== "live" && (
                      <p className="mt-2 text-[11px] font-medium" style={{ color: primary }}>
                        Mode Simulasi {mode === "demo" ? "Demo Read-Only" : "Creative Studio"} — data tidak tersimpan ke database.
                      </p>
                    )}
                  </div>

                  {submitted ? (
                    <motion.div
                      initial={motionProfile.reduced ? false : { opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="rounded-2xl p-6 text-center"
                      style={{ backgroundColor: hexWithAlpha(primary, 0.1) }}
                    >
                      <Check className="mx-auto h-8 w-8 mb-2" style={{ color: primary }} />
                      <p className="font-semibold">Konfirmasi Terkirim!</p>
                      <p className="mt-1 text-xs opacity-80">Terima kasih atas doa restu Anda.</p>
                      <button
                        type="button"
                        onClick={() => setSubmitted(false)}
                        className="mt-4 text-xs font-semibold underline cursor-pointer"
                        style={{ color: primary }}
                      >
                        Kirim Ucapan Lainnya
                      </button>
                    </motion.div>
                  ) : (
                    <form onSubmit={handleSubmitRsvp} className="space-y-4 text-sm">
                      <div>
                        <label className="mb-1 block text-xs font-semibold">Nama Tamu</label>
                        <input
                          required
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          placeholder="Nama lengkap Anda"
                          className="h-11 w-full rounded-xl border px-3.5 text-sm outline-none transition-shadow focus:ring-2"
                          style={{
                            backgroundColor: bg,
                            color: text,
                            borderColor: hexWithAlpha(primary, 0.35),
                          }}
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold">Status Kehadiran</label>
                          <select
                            value={rsvpStatus}
                            onChange={(e) => setRsvpStatus(e.target.value as typeof rsvpStatus)}
                            className="h-11 w-full rounded-xl border px-3 text-sm outline-none transition-shadow focus:ring-2"
                            style={{
                              backgroundColor: bg,
                              color: text,
                              borderColor: hexWithAlpha(primary, 0.35),
                            }}
                          >
                            <option value="ATTENDING">InsyaAllah / Pasti Hadir</option>
                            <option value="MAYBE">Masih Menyesuaikan Jadwal</option>
                            <option value="NOT_ATTENDING">Berhalangan Hadir</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-semibold">Jumlah Tamu</label>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={attendingCount}
                            onChange={(e) => setAttendingCount(e.target.value)}
                            className="h-11 w-full rounded-xl border px-3.5 text-sm outline-none transition-shadow focus:ring-2"
                            style={{
                              backgroundColor: bg,
                              color: text,
                              borderColor: hexWithAlpha(primary, 0.35),
                            }}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold">No. WhatsApp (Opsional)</label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0812xxxxxxxx"
                          className="h-11 w-full rounded-xl border px-3.5 text-sm outline-none transition-shadow focus:ring-2"
                          style={{
                            backgroundColor: bg,
                            color: text,
                            borderColor: hexWithAlpha(primary, 0.35),
                          }}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold">Ucapan &amp; Doa Restu</label>
                        <textarea
                          rows={3}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Tuliskan ucapan hangat dan doa terbaik untuk kedua mempelai..."
                          className="w-full rounded-xl border p-3.5 text-sm outline-none transition-shadow focus:ring-2"
                          style={{
                            backgroundColor: bg,
                            color: text,
                            borderColor: hexWithAlpha(primary, 0.35),
                          }}
                        />
                      </div>

                      <motion.button
                        type="submit"
                        whileHover={motionProfile.reduced ? undefined : { y: -1 }}
                        whileTap={motionProfile.reduced ? undefined : { scale: 0.98 }}
                        disabled={submitting}
                        className="ea-btn-editorial inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60"
                        style={{ backgroundColor: primary, color: buttonText }}
                      >
                        <Send className="h-4 w-4" />
                        {submitting ? "Mengirim..." : "Kirim Konfirmasi & Doa"}
                      </motion.button>
                    </form>
                  )}
                </div>
              </MotionSection>
            );
          }

          // 9. BUKU TAMU & UCAPAN
          if (sectionKey === "guestbook" && data.settings.showGuestbook) {
            return (
              <MotionSection
                key="guestbook"
                reveal={motionProfile.sectionRevealMap.guestbook}
                profile={motionProfile}
                className="mx-auto max-w-3xl px-4 py-8"
              >
                <h3 className="text-center text-2xl font-semibold mb-5" style={{ fontFamily: headingFont }}>
                  Buku Tamu &amp; Doa Restu ({wishes.length})
                </h3>
                {wishes.length === 0 ? (
                  <p className="text-center text-xs opacity-70">Jadilah tamu pertama yang mengirimkan ucapan.</p>
                ) : (
                  <div className="max-h-[32rem] overflow-y-auto px-1 pt-3 pb-2 ea-no-scrollbar">
                    <div className="columns-1 sm:columns-2 gap-4">
                      {wishes.map((w, wi) => (
                        <motion.div
                          key={w.id}
                          initial={motionProfile.reduced ? false : { opacity: 0, y: 14 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.3 }}
                          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: Math.min(wi, 4) * 0.05 }}
                          className="relative mb-4 break-inside-avoid px-5 pb-4 pt-6"
                          style={{
                            backgroundColor: surface,
                            border: `1px solid ${hexWithAlpha(text, 0.1)}`,
                            transform: motionProfile.reduced ? undefined : `rotate(${[-0.8, 0.6, -0.4, 0.9][wi % 4]}deg)`,
                            boxShadow: editorialAmbientShadow,
                          }}
                        >
                          <span
                            className="absolute left-1/2 top-0 h-4 w-16 -translate-x-1/2 -translate-y-1/2"
                            style={{ backgroundColor: hexWithAlpha(primary, 0.22) }}
                            aria-hidden="true"
                          />
                          <span
                            className="block text-4xl leading-[0.5]"
                            style={{ fontFamily: headingFont, color: primary }}
                            aria-hidden="true"
                          >
                            &ldquo;
                          </span>
                          <p
                            className="mt-2 text-[15px] italic leading-relaxed"
                            style={{ fontFamily: headingFont, opacity: w.message ? 0.92 : 0.6 }}
                          >
                            {w.message || "Turut berbahagia."}
                          </p>
                          <div
                            className="mt-4 flex items-end justify-between gap-2 border-t pt-2.5"
                            style={{ borderColor: hexWithAlpha(text, 0.1) }}
                          >
                            <p className="min-w-0 truncate text-[13px] font-semibold">— {w.guestName}</p>
                            <span
                              className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.18em]"
                              style={{ color: mutedText }}
                            >
                              {w.status === "ATTENDING"
                                ? "Hadir"
                                : w.status === "NOT_ATTENDING"
                                  ? "Berhalangan"
                                  : "Ragu"}
                            </span>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
              </MotionSection>
            );
          }

          // 10. DIGITAL GIFT
          if (sectionKey === "gift" && data.settings.showDigitalGift && (data.bankAccountNo || data.qrisImageUrl)) {
            return (
              <MotionSection
                key="gift"
                data-ea-section="gift"
                reveal={motionProfile.sectionRevealMap.gift}
                profile={motionProfile}
                className="mx-auto max-w-2xl px-4 py-10"
              >
                <div
                  className="rounded-3xl p-6 sm:p-8 text-center"
                  style={{
                    backgroundColor: surface,
                    border: `1px solid ${hexWithAlpha(primary, 0.24)}`,
                    boxShadow: editorialFloatShadow,
                  }}
                >
                  <Gift className="mx-auto h-6 w-6 mb-2" style={{ color: primary }} />
                  <h2 className="text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
                    Tanda Kasih &amp; Digital Gift
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm" style={{ color: mutedText }}>
                    Doa restu Anda adalah karunia terindah. Bagi yang ingin mengirimkan tanda kasih secara digital:
                  </p>

                  {data.bankAccountNo && (
                    <div
                      className="mt-5 rounded-2xl p-5 text-center"
                      style={{ backgroundColor: hexWithAlpha(primary, 0.08) }}
                    >
                      <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: primary }}>
                        {data.bankName || "Transfer Bank"}
                      </p>
                      <p className="mt-1 text-xl font-bold tracking-wider tabular-nums">{data.bankAccountNo}</p>
                      {data.bankAccountName && (
                        <p className="mt-1 text-xs opacity-80">a.n. {data.bankAccountName}</p>
                      )}
                      <motion.button
                        type="button"
                        whileTap={motionProfile.reduced ? undefined : { scale: 0.96 }}
                        onClick={handleCopyAccount}
                        className="ea-btn-editorial mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: primary, color: buttonText }}
                      >
                        {copiedBank ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedBank ? "Nomor Disalin ✓" : "Salin Nomor Rekening"}
                      </motion.button>
                    </div>
                  )}

                  {data.qrisImageUrl && (
                    <div className="mt-5 inline-flex flex-col items-center rounded-2xl border p-4" style={{ borderColor: hexWithAlpha(primary, 0.25) }}>
                      <img
                        src={data.qrisImageUrl}
                        alt="QRIS Amplop Digital"
                        loading="lazy"
                        className="h-36 w-36 rounded-xl object-contain bg-white p-1"
                      />
                      <span className="mt-2 text-[11px] opacity-75">Pindai QRIS untuk Amplop Digital</span>
                    </div>
                  )}
                </div>
              </MotionSection>
            );
          }

          // 11. LIVE STREAMING
          if (
            sectionKey === "liveStream" &&
            studioConfig.liveStreamUrl &&
            isSafeExternalHttpUrl(studioConfig.liveStreamUrl)
          ) {
            return (
              <MotionSection
                key="liveStream"
                reveal={motionProfile.sectionRevealMap.liveStream}
                profile={motionProfile}
                className="mx-auto max-w-2xl px-4 py-8"
              >
                <div
                  className="rounded-3xl p-6 text-center"
                  style={{
                    backgroundColor: surface,
                    border: `1px solid ${hexWithAlpha(primary, 0.24)}`,
                    boxShadow: editorialAmbientShadow,
                  }}
                >
                  <Tv className="mx-auto h-6 w-6 mb-2" style={{ color: primary }} />
                  <h3 className="text-xl sm:text-2xl font-semibold" style={{ fontFamily: headingFont }}>
                    {studioConfig.liveStreamTitle || "Siaran Langsung Pernikahan"}
                  </h3>
                  {studioConfig.liveStreamTime && (
                    <p className="mt-1 text-xs opacity-80">{studioConfig.liveStreamTime}</p>
                  )}
                  <a
                    href={studioConfig.liveStreamUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ea-btn-editorial mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                    style={{ backgroundColor: primary, color: buttonText }}
                  >
                    Tonton Live Streaming
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </MotionSection>
            );
          }

          // 12. PENUTUP + PERSONAL QR CHECK-IN TICKET
          if (sectionKey === "closing") {
            const closingPhoto = data.coverImageUrl || template.heroPhotoUrl || data.partner1PhotoUrl;
            return (
              <MotionSection
                key="closing"
                backdrop={{ src: backdrops.closing?.url, bg, text, accent: primary, dim: backdrops.closing?.dim ?? studioConfig.overlayOpacity, focus: backdrops.closing?.focus }}
                reveal={motionProfile.sectionRevealMap.closing}
                profile={motionProfile}
                className="mx-auto max-w-3xl px-4 py-14 text-center"
              >
                <footer>
                  {closingPhoto && (
                    <MaskedImageReveal
                      src={closingPhoto}
                      alt={coupleTitle}
                      reduced={motionProfile.reduced}
                      className="mx-auto mb-6 h-28 w-28 sm:h-32 sm:w-32 rounded-full border-2"
                      style={{
                        borderColor: hexWithAlpha(primary, 0.4),
                        boxShadow: editorialPhotoShadow,
                      }}
                    />
                  )}
                  {personalizedGuest?.qrDataUrl && (
                    <div
                      className="mx-auto mb-8 max-w-xs rounded-3xl p-5"
                      style={{
                        backgroundColor: surface,
                        border: `1px solid ${hexWithAlpha(primary, 0.26)}`,
                        boxShadow: editorialAmbientShadow,
                      }}
                    >
                      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold" style={{ color: primary }}>
                        <QrCode className="h-4 w-4" />
                        Kartu Check-In Personal
                      </div>
                      <img
                        src={personalizedGuest.qrDataUrl}
                        alt={`QR Check-in ${personalizedGuest.name}`}
                        loading="lazy"
                        className="mx-auto mt-3 h-40 w-40 rounded-xl bg-white p-2"
                      />
                      <p className="mt-2 text-sm font-semibold">{personalizedGuest.name}</p>
                      <p className="text-[11px] opacity-70">Tunjukkan QR ini di meja penerima tamu</p>
                    </div>
                  )}

                  <GentleFloatingElement disabled={motionProfile.reduced}>
                    <SectionDivider
                      pack={template.ornamentPack}
                      color={primary}
                      secondaryColor={secondary}
                      level={studioConfig.decorationStyle}
                    />
                  </GentleFloatingElement>

                  <p className="mt-4 text-sm sm:text-base leading-relaxed opacity-85">
                    {data.closingMessage ||
                      "Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir serta memberikan doa restu."}
                  </p>

                  <AnimatedHeading
                    text={coupleTitle}
                    mode="elegant-fade"
                    reduced={motionProfile.reduced}
                    as="p"
                    className="mt-5 text-3xl sm:text-4xl font-semibold"
                    style={{
                      fontFamily: template.typography.scriptFont ? scriptFont : headingFont,
                      color: primary,
                    }}
                  />
                  <p className="mt-6 text-[11px] opacity-60">
                    Dibuat dengan ❤️ di EverAfter Digital Wedding Platform • Template: {template.name}
                  </p>
                  {template.destinationMeta?.photoCredit && (
                    <p className="mt-1 text-[10px] opacity-50">
                      {template.destinationMeta.photoCredit}
                    </p>
                  )}
                </footer>
              </MotionSection>
            );
          }

          return null;
        })}
      </main>

      {/* Persistent Music Player (starts only after Buka Undangan) */}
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
        accentColor={primary}
        surfaceColor={surface}
        textColor={text}
        contained={contained}
      />

      {/* Fullscreen Slideshow Lightbox Modal */}
      <AnimatePresence>
        {lightboxIdx !== null && data.media[lightboxIdx] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className={`${contained ? "absolute" : "fixed"} inset-0 z-50 flex items-center justify-center bg-black/90 p-4`}
            onClick={() => setLightboxIdx(null)}
          >
            <div className="absolute top-4 right-4 flex items-center gap-2">
              {data.media.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideshowPlaying((p) => !p);
                  }}
                  aria-label={slideshowPlaying ? "Jeda slideshow" : "Putar slideshow"}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
                >
                  {slideshowPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{slideshowPlaying ? "Jeda" : "Slideshow"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Tutup foto"
                className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {data.media.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((i) => (i === null ? 0 : (i - 1 + data.media.length) % data.media.length));
                  }}
                  aria-label="Foto sebelumnya"
                  className="absolute left-3 sm:left-6 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((i) => (i === null ? 0 : (i + 1) % data.media.length));
                  }}
                  aria-label="Foto berikutnya"
                  className="absolute right-3 sm:right-6 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <motion.div
              key={lightboxIdx}
              initial={{ opacity: 0.4, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className="max-w-3xl text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={data.media[lightboxIdx]!.url}
                srcSet={buildSrcSet(data.media[lightboxIdx]!.url)}
                sizes="(min-width: 768px) 768px, 100vw"
                alt={data.media[lightboxIdx]!.caption || "Galeri"}
                className="max-h-[75vh] w-auto mx-auto rounded-2xl object-contain"
              />
              {data.media[lightboxIdx]!.caption && (
                <p className="mt-3 text-sm text-white/90">{data.media[lightboxIdx]!.caption}</p>
              )}
              <p className="mt-1 text-xs text-white/60">
                {lightboxIdx + 1} / {data.media.length}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionScope>
  );
}


/** Hero variants whose frame is already a full photo; they get no extra backdrop. */
const HERO_VARIANTS_WITH_OWN_PHOTO = new Set(["fullbleed-cinema", "cinematic-landscape", "magazine-cover"]);

/** Hero wrapper: stages label → title → text → button once the invitation is opened. */
function HeroShell({ children }: { children: React.ReactNode }) {
  return (
    <RevealGroup auto data-ea-section="hero">
      {children}
    </RevealGroup>
  );
}
