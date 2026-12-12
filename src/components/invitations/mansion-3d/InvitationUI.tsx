"use client";

import type { FormEvent, MutableRefObject } from "react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  ExternalLink,
  Gift,
  Heart,
  Home,
  Image as ImageIcon,
  Layers,
  MapPin,
  MousePointerClick,
  QrCode,
  Send,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Tv,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  Adapted3DWorldData,
  RsvpWishItem3D,
} from "@/lib/invitations/experience-3d/InvitationDataAdapter";
import type { ResolvedQualityTier } from "@/lib/invitations/experience-3d/PerformanceManager";
import { ROYAL_WEDDING_MANSION_ROOMS } from "@/lib/invitations/experience-3d/RoomNavigation";
import { resolveFontFamilyCss, type GraphicsQualityPreset, type MansionRoomId } from "@/lib/invitations/types";
import type { JoystickVector, LookDeltaAccumulator } from "./FirstPersonController";
import type { ActiveHoverTarget, ModalPanelTarget } from "./InteractionManager";

interface InvitationUIProps {
  adapted: Adapted3DWorldData;
  contained?: boolean;
  stage: "cover" | "loading" | "exploring";
  loadProgress: number;
  loadLabel: string;
  currentRoom: MansionRoomId;
  activePanel: ModalPanelTarget | null;
  hoverTarget: ActiveHoverTarget | null;
  menuOpen: boolean;
  quickNavOpen: boolean;
  settingsOpen: boolean;
  showHints: boolean;
  musicPlaying: boolean;
  musicMuted: boolean;
  pointerLocked: boolean;
  qualityTier: ResolvedQualityTier;
  preferredQuality: GraphicsQualityPreset;
  lookSensitivity: number;
  walkSpeed: number;
  wishes: RsvpWishItem3D[];
  joystickRef: MutableRefObject<JoystickVector>;
  lookDeltaRef: MutableRefObject<LookDeltaAccumulator>;
  onOpenInvitation: () => void;
  onFallback2D: () => void;
  onDismissHints: () => void;
  onJumpToRoom: (roomId: MansionRoomId) => void;
  onSetActivePanel: (panel: ModalPanelTarget | null) => void;
  onSetQuickNavOpen: (open: boolean) => void;
  onSetSettingsOpen: (open: boolean) => void;
  onSetMenuOpen: (open: boolean) => void;
  onToggleMusic: () => void;
  onTriggerInteract: () => void;
  onRequestPointerLock: () => void;
  onChangeQuality: (preset: GraphicsQualityPreset) => void;
  onChangeLookSensitivity: (val: number) => void;
  onChangeWalkSpeed: (val: number) => void;
  onAddWish: (wish: RsvpWishItem3D) => void;
}

function useLiveCountdown(targetIso: string | null) {
  const [diff, setDiff] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  useEffect(() => {
    if (!targetIso) return;
    const calc = () => {
      const ms = Math.max(0, new Date(targetIso).getTime() - Date.now());
      setDiff({
        days: Math.floor(ms / 86_400_000),
        hours: Math.floor((ms / 3_600_000) % 24),
        minutes: Math.floor((ms / 60_000) % 60),
        seconds: Math.floor((ms / 1000) % 60),
      });
    };
    calc();
    const t = window.setInterval(calc, 1000);
    return () => window.clearInterval(t);
  }, [targetIso]);
  return diff;
}

export function InvitationUI({
  adapted,
  contained = false,
  stage,
  loadProgress,
  loadLabel,
  currentRoom,
  activePanel,
  hoverTarget,
  menuOpen,
  quickNavOpen,
  settingsOpen,
  showHints,
  musicPlaying,
  musicMuted,
  pointerLocked,
  qualityTier,
  preferredQuality,
  lookSensitivity,
  walkSpeed,
  wishes,
  joystickRef,
  lookDeltaRef,
  onOpenInvitation,
  onFallback2D,
  onDismissHints,
  onJumpToRoom,
  onSetActivePanel,
  onSetQuickNavOpen,
  onSetSettingsOpen,
  onSetMenuOpen,
  onToggleMusic,
  onTriggerInteract,
  onRequestPointerLock,
  onChangeQuality,
  onChangeLookSensitivity,
  onChangeWalkSpeed,
  onAddWish,
}: InvitationUIProps) {
  const headingCss = resolveFontFamilyCss(adapted.fontHeading, "heading");
  const bodyCss = resolveFontFamilyCss(adapted.fontBody, "body");
  const countdown = useLiveCountdown(adapted.countdownTargetIso);
  const roomMeta = ROYAL_WEDDING_MANSION_ROOMS[currentRoom];

  // RSVP form state
  const [guestName, setGuestName] = useState(adapted.personalizedGuest?.name ?? "");
  const [phone, setPhone] = useState("");
  const [rsvpStatus, setRsvpStatus] = useState<"ATTENDING" | "NOT_ATTENDING" | "MAYBE">(
    "ATTENDING"
  );
  const [attendingCount, setAttendingCount] = useState(1);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);

  // Touch Virtual Joystick & Look Touch Pad state
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [joyTouchId, setJoyTouchId] = useState<number | null>(null);
  const [lookTouchStart, setLookTouchStart] = useState<{ id: number; x: number; y: number } | null>(
    null
  );

  async function handleRsvpSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const saved = await adapted.submitRsvp({
        guestName,
        phone,
        status: rsvpStatus,
        attendingCount,
        message,
      });
      onAddWish(saved);
      setSubmitted(true);
      setMessage("");
      toast.success(
        adapted.mode === "live"
          ? "Konfirmasi RSVP & doa Anda telah tersimpan."
          : "Simulasi Demo RSVP berhasil!"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan RSVP.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyBank() {
    if (!adapted.gift.bankAccountNo) return;
    navigator.clipboard.writeText(adapted.gift.bankAccountNo);
    setCopiedBank(true);
    toast.success("Nomor rekening berhasil disalin.");
    window.setTimeout(() => setCopiedBank(false), 2400);
  }

  const posMode = contained ? "absolute" : "fixed";

  return (
    <div
      className={`pointer-events-none ${posMode} inset-0 z-30 select-none overflow-hidden`}
      style={{ fontFamily: bodyCss }}
    >
      {/* ================================================================ */}
      {/* 1. OPENING COVER OVERLAY                                         */}
      {/* ================================================================ */}
      <AnimatePresence>
        {stage === "cover" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.45 }}
            className={`pointer-events-auto ${posMode} inset-0 z-50 flex items-center justify-center p-4`}
            style={{
              background:
                "radial-gradient(circle at 50% 35%, rgba(250, 246, 238, 0.96), rgba(226, 212, 185, 0.96))",
            }}
          >
            {adapted.coverImageUrl && (
              <img
                src={adapted.coverImageUrl}
                alt={adapted.coupleTitle}
                className="absolute inset-0 h-full w-full object-cover opacity-20"
              />
            )}
            <div className="relative z-10 w-full max-w-lg rounded-[2rem] border border-[#C5A059]/45 bg-[#FFFDF9]/92 p-7 text-center shadow-2xl backdrop-blur-md sm:p-10">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/40 bg-[#FAF3E4] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E6A2C]">
                <Sparkles className="h-3.5 w-3.5" />
                3D First-Person Mansion
              </span>

              <p className="mt-4 text-xs uppercase tracking-[0.22em] text-[#6E6254]">
                {adapted.openingHeadline}
              </p>

              <h1
                className="mt-2 text-3xl font-semibold leading-tight text-[#231F1A] sm:text-5xl"
                style={{ fontFamily: headingCss }}
              >
                {adapted.coupleTitle}
              </h1>

              {adapted.events[0]?.dateFormatted && (
                <p className="mt-2 text-xs sm:text-sm font-medium text-[#7B6951]">
                  {adapted.events[0].dateFormatted}
                </p>
              )}

              <div className="my-5 rounded-2xl border border-[#E8DFD3] bg-[#FAF6EE]/90 px-4 py-3 text-xs text-[#544A3D]">
                <p className="text-[11px] opacity-75">{adapted.greetingPrefix}</p>
                <p className="mt-0.5 text-sm font-semibold text-[#231F1A]">
                  {adapted.personalizedGuest?.name || "Tamu Undangan Terhormat"}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={onOpenInvitation}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#9C752F] px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#825F22] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Open Invitation
                </button>
                <button
                  type="button"
                  onClick={onFallback2D}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#C5A059]/45 bg-white/80 px-5 py-3 text-xs font-semibold text-[#544A3D] hover:bg-[#FAF6EE] cursor-pointer"
                >
                  Buka Versi Ringan (2D)
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================ */}
      {/* 2. 3D ASSET PROGRESS LOADING SCREEN                              */}
      {/* ================================================================ */}
      <AnimatePresence>
        {stage === "loading" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`pointer-events-auto ${posMode} inset-0 z-50 flex flex-col items-center justify-center bg-[#FAF6EE] p-6 text-center text-[#231F1A]`}
          >
            <div className="w-full max-w-md space-y-4 rounded-3xl border border-[#DFC99B] bg-white/90 p-7 shadow-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9C752F]">
                Mempersiapkan Royal Wedding Mansion
              </p>
              <h2 className="text-2xl font-semibold" style={{ fontFamily: headingCss }}>
                {adapted.coupleTitle}
              </h2>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE7D6]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C5A059] to-[#9C752F] transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(5, loadProgress))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#6E6254]">
                <span>{loadLabel}</span>
                <span className="font-semibold text-[#9C752F]">{loadProgress}%</span>
              </div>
              <button
                type="button"
                onClick={onFallback2D}
                className="text-xs font-medium text-[#7B6951] underline hover:text-[#231F1A] cursor-pointer"
              >
                Buka versi ringan (2D) tanpa menunggu
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================ */}
      {/* 3. ACTIVE FIRST-PERSON EXPLORATION HUD                           */}
      {/* ================================================================ */}
      {stage === "exploring" && (
        <>
          {/* Top Bar */}
          <div className="pointer-events-none flex flex-wrap items-start justify-between gap-2 p-3 sm:p-5">
            {/* Room Indicator */}
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-[#C5A059]/40 bg-[#FFFDF9]/90 px-3.5 py-2 shadow-md backdrop-blur-md">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#9C752F] text-xs font-semibold text-white">
                {adapted.shortInitials.replace(/\s+/g, "")}
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9C752F]">
                  {roomMeta.subtitle}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-[#231F1A]">{roomMeta.name}</p>
              </div>
            </div>

            {/* Action Pills */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onJumpToRoom("grand-lobby")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5A059]/40 bg-[#FFFDF9]/90 px-3 py-2 text-xs font-semibold text-[#231F1A] shadow-sm backdrop-blur-md hover:bg-[#FAF3E4] cursor-pointer"
                title="Kembali ke Grand Lobby"
              >
                <Home className="h-3.5 w-3.5 text-[#9C752F]" />
                <span className="hidden sm:inline">Grand Lobby</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSetQuickNavOpen(!quickNavOpen);
                  onSetSettingsOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5A059]/40 bg-[#9C752F] px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#825F22] cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5" />
                Ruangan
              </button>

              {adapted.music.url && (
                <button
                  type="button"
                  onClick={onToggleMusic}
                  aria-label="Kontrol Audio"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#C5A059]/40 bg-[#FFFDF9]/90 px-3 py-2 text-xs font-semibold text-[#231F1A] shadow-sm backdrop-blur-md hover:bg-[#FAF3E4] cursor-pointer"
                >
                  {musicPlaying && !musicMuted ? (
                    <Volume2 className="h-3.5 w-3.5 text-[#9C752F]" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-[#6E6254]" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onSetSettingsOpen(!settingsOpen);
                  onSetQuickNavOpen(false);
                }}
                aria-label="Pengaturan 3D"
                className="inline-flex items-center gap-1 rounded-xl border border-[#C5A059]/40 bg-[#FFFDF9]/90 px-3 py-2 text-xs font-semibold text-[#231F1A] shadow-sm backdrop-blur-md hover:bg-[#FAF3E4] cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5 text-[#9C752F]" />
                <span className="hidden md:inline">Kualitas ({qualityTier.toUpperCase()})</span>
              </button>

              <button
                type="button"
                onClick={onFallback2D}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E8DFD3] bg-[#FFFDF9]/90 px-3 py-2 text-xs font-semibold text-[#544A3D] shadow-sm backdrop-blur-md hover:bg-white cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Versi Ringan (2D)</span>
                <span className="sm:hidden">2D</span>
              </button>
            </div>
          </div>

          {/* Controls Coachmark */}
          <AnimatePresence>
            {showHints && !activePanel && !menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="pointer-events-auto mx-auto mt-1 flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-[#C5A059]/40 bg-[#231F1A]/85 px-4 py-2 text-[11px] text-[#FAF6EE] shadow-lg backdrop-blur-md"
              >
                <span>
                  <strong className="text-[#E6C57A]">Desktop:</strong> WASD jalan &bull; Shift lari
                  &bull; Drag / Pointer Lock arah pandang &bull; Klik / [E] interaksi &bull; ESC menu.{" "}
                  <strong className="text-[#E6C57A]">Mobile:</strong> Joystick kiri &bull; Geser kanan.
                </span>
                <button
                  type="button"
                  onClick={onDismissHints}
                  className="shrink-0 rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/25 cursor-pointer"
                >
                  Mengerti
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Center Crosshair Reticle + Interactive Object Tooltip */}
          {!activePanel && !menuOpen && (
            <div className={`pointer-events-none ${posMode} inset-0 flex flex-col items-center justify-center`}>
              <div
                className={`rounded-full transition-all duration-150 ${
                  hoverTarget
                    ? "h-5 w-5 border-2 border-[#C5A059] bg-[#C5A059]/30 scale-125"
                    : "h-2 w-2 bg-white/80 shadow"
                }`}
              />
              {hoverTarget && (
                <div className="mt-4 rounded-2xl border border-[#C5A059]/55 bg-[#231F1A]/90 px-4 py-2 text-center text-white shadow-xl backdrop-blur-md">
                  <p className="text-xs font-semibold text-[#F2D58C]">{hoverTarget.name}</p>
                  <p className="text-[11px] text-white/85">{hoverTarget.tooltip}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-[#DFC99B]">
                    Klik / Tekan [E]: {hoverTarget.actionLabel}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Contextual Interact Button + Desktop Pointer Lock Helper */}
          {!activePanel && !menuOpen && (
            <div className={`pointer-events-none ${posMode} inset-x-0 bottom-4 flex items-end justify-between px-4 sm:px-6`}>
              {/* Mobile Left Virtual Joystick */}
              <div
                className="pointer-events-auto md:hidden relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-[#C5A059]/50 bg-[#231F1A]/45 backdrop-blur-sm"
                onTouchStart={(e) => {
                  const t = e.changedTouches[0];
                  if (!t) return;
                  setJoyTouchId(t.identifier);
                }}
                onTouchMove={(e) => {
                  const t = Array.from(e.touches).find((item) => item.identifier === joyTouchId);
                  if (!t) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const cx = rect.left + rect.width / 2;
                  const cy = rect.top + rect.height / 2;
                  const maxR = 38;
                  const dx = t.clientX - cx;
                  const dy = t.clientY - cy;
                  const dist = Math.hypot(dx, dy) || 1;
                  const clampD = Math.min(maxR, dist);
                  const nx = (dx / dist) * (clampD / maxR);
                  const ny = -(dy / dist) * (clampD / maxR);
                  joystickRef.current.x = nx;
                  joystickRef.current.y = ny;
                  setJoyKnob({ x: (dx / dist) * clampD, y: (dy / dist) * clampD });
                }}
                onTouchEnd={() => {
                  setJoyTouchId(null);
                  joystickRef.current.x = 0;
                  joystickRef.current.y = 0;
                  setJoyKnob({ x: 0, y: 0 });
                }}
                onTouchCancel={() => {
                  setJoyTouchId(null);
                  joystickRef.current.x = 0;
                  joystickRef.current.y = 0;
                  setJoyKnob({ x: 0, y: 0 });
                }}
              >
                <div
                  className="h-11 w-11 rounded-full border border-white/50 bg-[#C5A059]/90 shadow-lg"
                  style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                />
              </div>

              {/* Center Interactive Trigger CTA */}
              <div className="pointer-events-auto mx-auto flex flex-col items-center gap-2">
                {hoverTarget && (
                  <button
                    type="button"
                    onClick={onTriggerInteract}
                    className="inline-flex items-center gap-2 rounded-full bg-[#9C752F] px-5 py-2.5 text-xs font-semibold text-white shadow-xl ring-2 ring-[#F2D58C]/60 hover:bg-[#825F22] cursor-pointer"
                  >
                    <MousePointerClick className="h-4 w-4" />
                    {hoverTarget.actionLabel}
                  </button>
                )}

                {!pointerLocked && (
                  <button
                    type="button"
                    onClick={onRequestPointerLock}
                    className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#231F1A]/75 px-3.5 py-1.5 text-[11px] font-medium text-[#FAF6EE] backdrop-blur-md hover:bg-[#231F1A] cursor-pointer"
                  >
                    Mode Bebas Mouse (Pointer Lock)
                  </button>
                )}
              </div>

              {/* Mobile Right Look Drag Zone */}
              <div
                className="pointer-events-auto md:hidden flex h-28 w-28 touch-none items-center justify-center rounded-full border border-white/25 bg-[#231F1A]/35 text-[10px] font-medium text-white/80 backdrop-blur-sm text-center p-2"
                onTouchStart={(e) => {
                  const t = e.changedTouches[0];
                  if (!t) return;
                  setLookTouchStart({ id: t.identifier, x: t.clientX, y: t.clientY });
                }}
                onTouchMove={(e) => {
                  if (!lookTouchStart) return;
                  const t = Array.from(e.touches).find((item) => item.identifier === lookTouchStart.id);
                  if (!t) return;
                  const dx = t.clientX - lookTouchStart.x;
                  const dy = t.clientY - lookTouchStart.y;
                  lookDeltaRef.current.yaw += dx;
                  lookDeltaRef.current.pitch += dy;
                  setLookTouchStart({ id: t.identifier, x: t.clientX, y: t.clientY });
                }}
                onTouchEnd={() => setLookTouchStart(null)}
                onTouchCancel={() => setLookTouchStart(null)}
              >
                Geser Kamera
              </div>
            </div>
          )}

          {/* Quick Navigation Rooms Drawer */}
          <AnimatePresence>
            {quickNavOpen && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="pointer-events-auto fixed top-20 right-4 z-40 w-72 max-h-[72vh] overflow-y-auto rounded-3xl border border-[#C5A059]/45 bg-[#FFFDF9]/96 p-4 shadow-2xl backdrop-blur-md"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#EFE7D6]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#9C752F]">
                    Navigasi Ruangan Mansion
                  </p>
                  <button
                    type="button"
                    onClick={() => onSetQuickNavOpen(false)}
                    className="rounded-lg p-1 text-[#6E6254] hover:bg-[#FAF3E4] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2.5 space-y-1.5">
                  {adapted.orderedRooms.map((rId) => {
                    const meta = ROYAL_WEDDING_MANSION_ROOMS[rId];
                    const active = currentRoom === rId;
                    return (
                      <button
                        key={rId}
                        type="button"
                        onClick={() => onJumpToRoom(rId)}
                        className={`w-full rounded-xl px-3 py-2 text-left transition cursor-pointer ${
                          active
                            ? "bg-[#9C752F] text-white"
                            : "border border-[#EFE7D6] bg-[#FAF6EE]/80 text-[#231F1A] hover:bg-[#FAF3E4]"
                        }`}
                      >
                        <p className="text-xs font-semibold">{meta.name}</p>
                        <p className={`text-[10px] ${active ? "text-white/80" : "text-[#6E6254]"}`}>
                          {meta.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 3D Quality & Sensitivity Settings Drawer */}
          <AnimatePresence>
            {settingsOpen && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="pointer-events-auto fixed top-20 right-4 z-40 w-72 rounded-3xl border border-[#C5A059]/45 bg-[#FFFDF9]/96 p-4 shadow-2xl backdrop-blur-md space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#EFE7D6]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#9C752F] flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Pengaturan 3D
                  </p>
                  <button
                    type="button"
                    onClick={() => onSetSettingsOpen(false)}
                    className="rounded-lg p-1 text-[#6E6254] hover:bg-[#FAF3E4] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#231F1A] mb-1">
                    Kualitas Grafis (Aktif: {qualityTier.toUpperCase()})
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(["auto", "low", "medium", "high"] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onChangeQuality(q)}
                        className={`rounded-lg py-1.5 text-[10px] font-semibold uppercase cursor-pointer ${
                          preferredQuality === q
                            ? "bg-[#9C752F] text-white"
                            : "bg-[#FAF6EE] text-[#544A3D] hover:bg-[#EFE7D6]"
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-semibold text-[#231F1A]">Sensitivitas Kamera</span>
                    <span>{lookSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1.8"
                    step="0.1"
                    value={lookSensitivity}
                    onChange={(e) => onChangeLookSensitivity(Number(e.target.value))}
                    className="w-full accent-[#9C752F]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-semibold text-[#231F1A]">Kecepatan Jalan</span>
                    <span>{walkSpeed.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.6"
                    max="1.6"
                    step="0.1"
                    value={walkSpeed}
                    onChange={(e) => onChangeWalkSpeed(Number(e.target.value))}
                    className="w-full accent-[#9C752F]"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ESC Pause / Menu Overlay */}
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`pointer-events-auto ${posMode} inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm`}
              >
                <div className="w-full max-w-sm rounded-3xl border border-[#C5A059]/50 bg-[#FFFDF9] p-6 text-center shadow-2xl space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#9C752F]">
                    Menu Eksplorasi
                  </p>
                  <h3 className="text-2xl font-semibold text-[#231F1A]" style={{ fontFamily: headingCss }}>
                    {adapted.coupleTitle}
                  </h3>
                  <div className="grid gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onSetMenuOpen(false)}
                      className="rounded-xl bg-[#9C752F] py-2.5 text-xs font-semibold text-white hover:bg-[#825F22] cursor-pointer"
                    >
                      Lanjutkan Eksplorasi
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMenuOpen(false);
                        onSetActivePanel({ type: "events", focusCountdown: false });
                      }}
                      className="rounded-xl border border-[#DFC99B] bg-[#FAF6EE] py-2.5 text-xs font-semibold text-[#231F1A] cursor-pointer"
                    >
                      Lihat Info Acara &amp; Countdown
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMenuOpen(false);
                        onSetActivePanel({ type: "rsvp" });
                      }}
                      className="rounded-xl border border-[#DFC99B] bg-[#FAF6EE] py-2.5 text-xs font-semibold text-[#231F1A] cursor-pointer"
                    >
                      Kirim RSVP &amp; Ucapan
                    </button>
                    <button
                      type="button"
                      onClick={onFallback2D}
                      className="rounded-xl border border-[#E8DFD3] py-2.5 text-xs font-semibold text-[#6E6254] hover:bg-[#FAF6EE] cursor-pointer"
                    >
                      Keluar ke Versi Ringan (2D)
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ================================================================ */}
          {/* 4. LUXURY 2D INFORMATION PANELS (HYBRID UI)                      */}
          {/* ================================================================ */}
          <AnimatePresence>
            {activePanel && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`pointer-events-auto ${posMode} inset-0 z-40 flex items-center justify-center bg-black/60 p-3 sm:p-6 backdrop-blur-sm`}
                onClick={() => onSetActivePanel(null)}
              >
                <motion.div
                  initial={{ opacity: 0, y: 18, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.98 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-[1.75rem] border border-[#DFC99B] bg-[#FFFDF9] p-5 sm:p-8 text-[#231F1A] shadow-2xl"
                >
                  <button
                    type="button"
                    onClick={() => onSetActivePanel(null)}
                    aria-label="Tutup panel"
                    className="sticky top-0 float-right rounded-full border border-[#E8DFD3] bg-[#FAF6EE] p-2 text-[#544A3D] hover:bg-[#EFE7D6] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  {/* COUPLE PROFILE PANEL */}
                  {activePanel.type === "couple" && (
                    <div className="space-y-5 text-center">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#9C752F]">
                        <Users className="h-4 w-4" /> Mempelai Berbahagia
                      </span>
                      <h3 className="text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingCss }}>
                        {adapted.greetingTitle}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#6E6254] leading-relaxed">
                        {adapted.greetingBody}
                      </p>
                      <div className="grid gap-4 sm:grid-cols-2 pt-2">
                        {[adapted.partner1, adapted.partner2].map((p, idx) => (
                          <div
                            key={idx}
                            className="rounded-2xl border border-[#E6DAC2] bg-[#FAF6EE] p-5"
                          >
                            {p.photoUrl && (
                              <img
                                src={p.photoUrl}
                                alt={p.fullName}
                                className="mx-auto mb-3 h-28 w-28 rounded-full border-2 border-[#C5A059]/60 object-cover"
                              />
                            )}
                            <p className="text-xl font-semibold" style={{ fontFamily: headingCss }}>
                              {p.fullName}
                            </p>
                            {p.parents && (
                              <p className="mt-1 text-xs text-[#6E6254]">{p.parents}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* GALLERY 2D LIGHTBOX PANEL */}
                  {activePanel.type === "gallery" && (
                    <div className="space-y-4 text-center">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#9C752F]">
                        <ImageIcon className="h-4 w-4" /> Galeri Prewedding
                      </span>
                      {adapted.galleryFrames.length === 0 ? (
                        <p className="text-sm text-[#6E6254] py-8">Belum ada foto galeri diunggah.</p>
                      ) : (
                        (() => {
                          const curIdx = Math.min(
                            Math.max(0, activePanel.index),
                            adapted.galleryFrames.length - 1
                          );
                          const frame = adapted.galleryFrames[curIdx]!;
                          return (
                            <>
                              <div className="overflow-hidden rounded-2xl border border-[#DFC99B] bg-[#1F1B16]">
                                <img
                                  src={frame.url}
                                  alt={frame.caption}
                                  className="mx-auto max-h-[55vh] w-full object-contain"
                                />
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetActivePanel({
                                      type: "gallery",
                                      index:
                                        (curIdx - 1 + adapted.galleryFrames.length) %
                                        adapted.galleryFrames.length,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-xl border border-[#DFC99B] px-3 py-1.5 text-xs font-semibold hover:bg-[#FAF6EE] cursor-pointer"
                                >
                                  <ChevronLeft className="h-4 w-4" /> Sebelumnya
                                </button>
                                <p className="text-xs text-[#6E6254]">
                                  {frame.caption} ({curIdx + 1}/{adapted.galleryFrames.length})
                                </p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetActivePanel({
                                      type: "gallery",
                                      index: (curIdx + 1) % adapted.galleryFrames.length,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-xl border border-[#DFC99B] px-3 py-1.5 text-xs font-semibold hover:bg-[#FAF6EE] cursor-pointer"
                                >
                                  Berikutnya <ChevronRight className="h-4 w-4" />
                                </button>
                              </div>
                            </>
                          );
                        })()
                      )}
                    </div>
                  )}

                  {/* LOVE STORY PANEL */}
                  {activePanel.type === "story" && (
                    <div className="space-y-4">
                      <div className="text-center">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#9C752F]">
                          <Heart className="h-4 w-4" /> Kisah Cinta Kami
                        </span>
                        <h3 className="mt-1 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingCss }}>
                          {adapted.coupleTitle}
                        </h3>
                      </div>
                      <div className="space-y-3 pt-2">
                        {adapted.storyChapters.map((chap, idx) => (
                          <div
                            key={chap.id}
                            className={`rounded-2xl border p-4 transition ${
                              activePanel.chapterIndex === idx
                                ? "border-[#9C752F] bg-[#FAF3E4]"
                                : "border-[#E6DAC2] bg-[#FAF6EE]/70"
                            }`}
                          >
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9C752F]">
                              {chap.label} &mdash; {chap.title}
                            </p>
                            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#3F3830]">
                              {chap.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* EVENTS & COUNTDOWN PANEL */}
                  {activePanel.type === "events" && (
                    <div className="space-y-5">
                      <div className="text-center">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#9C752F]">
                          <Calendar className="h-4 w-4" /> Rangkaian Acara &amp; Countdown
                        </span>
                        <h3 className="mt-1 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingCss }}>
                          {adapted.coupleTitle}
                        </h3>
                      </div>

                      {adapted.showCountdown && adapted.countdownTargetIso && (
                        <div className="rounded-2xl border border-[#DFC99B] bg-[#FAF6EE] p-4 text-center">
                          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9C752F]">
                            {adapted.countdownLabel}
                          </p>
                          <div className="mt-3 grid grid-cols-4 gap-2">
                            {[
                              { val: countdown.days, lbl: "Hari" },
                              { val: countdown.hours, lbl: "Jam" },
                              { val: countdown.minutes, lbl: "Menit" },
                              { val: countdown.seconds, lbl: "Detik" },
                            ].map((item) => (
                              <div key={item.lbl} className="rounded-xl bg-white py-2 shadow-xs">
                                <p className="text-xl sm:text-2xl font-bold text-[#9C752F]">
                                  {String(item.val).padStart(2, "0")}
                                </p>
                                <p className="text-[10px] uppercase tracking-wider text-[#6E6254]">
                                  {item.lbl}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        {adapted.events.map((ev) => (
                          <div
                            key={ev.key}
                            className="rounded-2xl border border-[#E6DAC2] bg-[#FAF6EE] p-4 space-y-1.5"
                          >
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#9C752F]">
                              {ev.title}
                            </p>
                            <p className="text-sm font-semibold text-[#231F1A]">
                              {ev.dateFormatted}
                            </p>
                            <p className="text-xs text-[#6E6254]">{ev.timeText}</p>
                            <p className="text-xs font-medium text-[#3F3830] pt-1">{ev.venue}</p>
                            {ev.address && <p className="text-[11px] text-[#6E6254]">{ev.address}</p>}
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap justify-center gap-2">
                        {adapted.googleMapsUrl && (
                          <a
                            href={adapted.googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#9C752F] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#825F22]"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            Buka Google Maps
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {adapted.liveStream && (
                          <a
                            href={adapted.liveStream.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059] px-5 py-2.5 text-xs font-semibold text-[#9C752F] hover:bg-[#FAF6EE]"
                          >
                            <Tv className="h-3.5 w-3.5" />
                            {adapted.liveStream.title}
                          </a>
                        )}
                      </div>

                      {adapted.personalizedGuest?.qrDataUrl && (
                        <div className="mx-auto max-w-xs rounded-2xl border border-[#DFC99B] bg-[#FAF6EE] p-4 text-center">
                          <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#9C752F]">
                            <QrCode className="h-4 w-4" /> Tiket Check-In Personal
                          </p>
                          <img
                            src={adapted.personalizedGuest.qrDataUrl}
                            alt="QR Check-in"
                            className="mx-auto mt-2 h-32 w-32 rounded-xl bg-white p-1.5"
                          />
                          <p className="mt-1.5 text-xs font-semibold">{adapted.personalizedGuest.name}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* RSVP & GUESTBOOK PANEL */}
                  {(activePanel.type === "rsvp" || activePanel.type === "guestbook") && (
                    <div className="space-y-5">
                      <div className="text-center">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#9C752F]">
                          <BookOpen className="h-4 w-4" /> Konfirmasi Kehadiran &amp; Ucapan
                        </span>
                        <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingCss }}>
                          Reception &amp; Guestbook Desk
                        </h3>
                      </div>

                      {adapted.showRsvp && (
                        <form onSubmit={handleRsvpSubmit} className="space-y-3 rounded-2xl border border-[#E6DAC2] bg-[#FAF6EE] p-4">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="block text-[11px] font-semibold mb-1">Nama Lengkap</label>
                              <input
                                type="text"
                                required
                                value={guestName}
                                onChange={(e) => setGuestName(e.target.value)}
                                placeholder="Nama Bapak/Ibu/Saudara/i"
                                className="h-10 w-full rounded-xl border border-[#DFC99B] bg-white px-3 text-xs outline-none focus:border-[#9C752F]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold mb-1">No. WhatsApp (Opsional)</label>
                              <input
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0812..."
                                className="h-10 w-full rounded-xl border border-[#DFC99B] bg-white px-3 text-xs outline-none focus:border-[#9C752F]"
                              />
                            </div>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-3">
                            {(
                              [
                                { id: "ATTENDING", label: "Hadir" },
                                { id: "MAYBE", label: "Mungkin" },
                                { id: "NOT_ATTENDING", label: "Tidak Hadir" },
                              ] as const
                            ).map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => setRsvpStatus(st.id)}
                                className={`h-9 rounded-xl text-xs font-semibold cursor-pointer ${
                                  rsvpStatus === st.id
                                    ? "bg-[#9C752F] text-white"
                                    : "border border-[#DFC99B] bg-white text-[#544A3D]"
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>

                          {rsvpStatus === "ATTENDING" && (
                            <div>
                              <label className="block text-[11px] font-semibold mb-1">Jumlah Tamu</label>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={attendingCount}
                                onChange={(e) => setAttendingCount(Number(e.target.value) || 1)}
                                className="h-10 w-28 rounded-xl border border-[#DFC99B] bg-white px-3 text-xs"
                              />
                            </div>
                          )}

                          <div>
                            <label className="block text-[11px] font-semibold mb-1">Ucapan &amp; Doa Restu</label>
                            <textarea
                              rows={3}
                              value={message}
                              onChange={(e) => setMessage(e.target.value)}
                              placeholder="Tuliskan doa terbaik Anda untuk kedua mempelai..."
                              className="w-full rounded-xl border border-[#DFC99B] bg-white p-3 text-xs outline-none focus:border-[#9C752F]"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#9C752F] py-2.5 text-xs font-semibold text-white hover:bg-[#825F22] disabled:opacity-60 cursor-pointer"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {submitting
                              ? "Mengirim..."
                              : submitted
                                ? "Kirim Ucapan Lagi"
                                : "Kirim RSVP & Ucapan"}
                          </button>
                        </form>
                      )}

                      {adapted.showGuestbook && wishes.length > 0 && (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#9C752F]">
                            Ucapan Tamu ({wishes.length})
                          </p>
                          {wishes.map((w) => (
                            <div
                              key={w.id}
                              className="rounded-xl border border-[#EFE7D6] bg-white p-3 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#231F1A]">{w.guestName}</span>
                                <span className="rounded-full bg-[#FAF3E4] px-2 py-0.5 text-[10px] font-semibold text-[#9C752F]">
                                  {w.status === "ATTENDING"
                                    ? "Hadir"
                                    : w.status === "NOT_ATTENDING"
                                      ? "Berhalangan"
                                      : "Mungkin"}
                                </span>
                              </div>
                              {w.message && <p className="mt-1 text-[#544A3D]">{w.message}</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* WEDDING GIFT PANEL */}
                  {activePanel.type === "gift" && (
                    <div className="space-y-4 text-center">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#9C752F]">
                        <Gift className="h-4 w-4" /> Tanda Kasih &amp; Wedding Gift
                      </span>
                      <h3 className="text-2xl font-semibold" style={{ fontFamily: headingCss }}>
                        Wedding Gift Corner
                      </h3>
                      <p className="text-xs text-[#6E6254]">
                        Doa restu Anda merupakan karunia terindah. Bagi yang ingin mengirimkan tanda kasih:
                      </p>

                      {adapted.gift.bankAccountNo && (
                        <div className="rounded-2xl border border-[#DFC99B] bg-[#FAF6EE] p-5">
                          <p className="text-xs font-semibold uppercase tracking-widest text-[#9C752F]">
                            {adapted.gift.bankName || "Transfer Bank / E-Wallet"}
                          </p>
                          <p className="mt-1 text-xl font-bold tracking-wider">
                            {adapted.gift.bankAccountNo}
                          </p>
                          {adapted.gift.bankAccountName && (
                            <p className="mt-0.5 text-xs text-[#6E6254]">
                              a.n. {adapted.gift.bankAccountName}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={handleCopyBank}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#9C752F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#825F22] cursor-pointer"
                          >
                            {copiedBank ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedBank ? "Nomor Disalin ✓" : "Salin Nomor Rekening"}
                          </button>
                        </div>
                      )}

                      {adapted.gift.qrisImageUrl && (
                        <div className="inline-flex flex-col items-center rounded-2xl border border-[#DFC99B] bg-white p-4">
                          <img
                            src={adapted.gift.qrisImageUrl}
                            alt="QRIS Digital Gift"
                            className="h-36 w-36 object-contain"
                          />
                          <span className="mt-2 text-[11px] text-[#6E6254]">Scan QRIS Digital Gift</span>
                        </div>
                      )}

                      {adapted.gift.shippingAddress && (
                        <div className="rounded-2xl border border-[#E6DAC2] bg-[#FAF6EE] p-4 text-left text-xs">
                          <p className="font-semibold text-[#9C752F] uppercase tracking-wider text-[10px]">
                            Alamat Pengiriman Hadiah Fisik
                          </p>
                          <p className="mt-1 text-[#231F1A] leading-relaxed">
                            {adapted.gift.shippingAddress}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
