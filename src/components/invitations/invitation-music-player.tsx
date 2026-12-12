"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Play, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import { AmbientMusicSynth } from "@/lib/invitations/ambient-synth";
import { isValidLibraryMusicUrl } from "@/lib/invitations/templates-registry";
import { hexWithAlpha, suggestReadableTextColor, type MusicModeType } from "@/lib/invitations/types";

interface InvitationMusicPlayerProps {
  enabled: boolean;
  musicUrl: string | null;
  musicTitle?: string | null;
  musicMode?: MusicModeType;
  musicLoop?: boolean;
  musicStartSeconds?: number;
  musicAutoplayAfterOpen?: boolean;
  quranVerseTitle?: string | null;
  qariName?: string | null;
  started: boolean;
  volume?: number;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  contained?: boolean;
  /** Overrides the default floating position (used by themes without a bottom nav bar). */
  positionClassName?: string;
}

export function InvitationMusicPlayer({
  enabled,
  musicUrl,
  musicTitle,
  musicMode = "library",
  musicLoop = true,
  musicStartSeconds = 0,
  musicAutoplayAfterOpen = true,
  quranVerseTitle,
  qariName,
  started,
  volume = 0.65,
  accentColor,
  surfaceColor,
  textColor,
  contained = false,
  positionClassName,
}: InvitationMusicPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [localVolume, setLocalVolume] = useState(volume);
  const [expanded, setExpanded] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const synthRef = useRef<AmbientMusicSynth | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isDisabledMode = !enabled || musicMode === "none";
  const resolvedUrl = musicUrl || "everafter-lib:eternal-vow";
  const isLibrary = musicMode !== "quran" && isValidLibraryMusicUrl(resolvedUrl);
  const effectiveLoop = musicMode === "quran" ? false : musicLoop;

  useEffect(() => {
    setLocalVolume(volume);
  }, [volume]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      synthRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Respond to `started` (after user clicks "Buka Undangan") or track change
  useEffect(() => {
    if (isDisabledMode || !started || !musicAutoplayAfterOpen) {
      synthRef.current?.pause();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      return;
    }

    setAudioError(false);
    setAutoplayBlocked(false);

    if (isLibrary) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (!synthRef.current) {
        synthRef.current = new AmbientMusicSynth();
      }
      const ok = synthRef.current.play(resolvedUrl, localVolume);
      setIsPlaying(ok);
    } else {
      synthRef.current?.pause();
      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.onended = () => setIsPlaying(false);
      }
      audioRef.current.loop = effectiveLoop;
      if (audioRef.current.src !== new URL(resolvedUrl, window.location.origin).href) {
        audioRef.current.src = resolvedUrl;
      }
      audioRef.current.volume = localVolume;
      if (musicStartSeconds > 0 && audioRef.current.currentTime < 1) {
        try {
          audioRef.current.currentTime = musicStartSeconds;
        } catch {
          // Wait until metadata loads if needed
        }
      }
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          setAutoplayBlocked(false);
        })
        .catch(() => {
          setIsPlaying(false);
          setAutoplayBlocked(true);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDisabledMode, started, musicAutoplayAfterOpen, resolvedUrl, isLibrary, effectiveLoop, musicStartSeconds]);

  // Live volume sync
  useEffect(() => {
    synthRef.current?.setVolume(localVolume);
    if (audioRef.current) {
      audioRef.current.volume = localVolume;
    }
  }, [localVolume]);

  if (isDisabledMode) return null;

  const togglePlay = () => {
    if (isDisabledMode) return;
    if (isPlaying) {
      synthRef.current?.pause();
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }

    setAudioError(false);
    setAutoplayBlocked(false);
    if (isLibrary) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (!synthRef.current) synthRef.current = new AmbientMusicSynth();
      const ok = synthRef.current.play(resolvedUrl, localVolume);
      setIsPlaying(ok);
    } else {
      synthRef.current?.pause();
      if (!audioRef.current) {
        audioRef.current = new Audio(resolvedUrl);
        audioRef.current.onended = () => setIsPlaying(false);
      }
      audioRef.current.loop = effectiveLoop;
      if (musicStartSeconds > 0 && audioRef.current.currentTime < 1) {
        try {
          audioRef.current.currentTime = musicStartSeconds;
        } catch {
          // Ignore seek before metadata
        }
      }
      audioRef.current.volume = localVolume;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setAudioError(true);
        });
    }
  };

  const posClass =
    positionClassName ??
    (contained ? "sticky bottom-20 z-30 ml-auto mr-3 w-fit" : "fixed bottom-20 right-4 z-40 lg:bottom-6 lg:right-6");
  const displayLabel =
    musicMode === "quran"
      ? quranVerseTitle || musicTitle || "Lantunan Al-Qur'an"
      : musicTitle || (isLibrary ? "Musik Latar EverAfter" : "Audio Pribadi");
  const statusLabel =
    autoplayBlocked && !isPlaying
      ? "Ketuk untuk Putar"
      : isPlaying
        ? musicMode === "quran"
          ? "Murotal Aktif"
          : "Sedang Diputar"
        : musicMode === "quran"
          ? "Murotal"
          : "Musik";
  const editorialEase = [0.22, 1, 0.36, 1] as const;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: editorialEase }}
      className={`${posClass} flex flex-col items-end gap-2`}
    >
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.35, ease: editorialEase }}
            className="w-60 px-4 py-3.5 backdrop-blur-md"
            style={{
              backgroundColor: hexWithAlpha(surfaceColor, 0.96),
              color: textColor,
              border: `1px solid ${hexWithAlpha(textColor, 0.14)}`,
              boxShadow: "0 18px 40px -24px rgba(20, 18, 16, 0.35)",
            }}
          >
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] opacity-60">{statusLabel}</p>
            <p className="mt-1 truncate text-[13px] font-medium">{displayLabel}</p>
            {musicMode === "quran" && qariName && (
              <p className="mt-0.5 truncate text-[11px] opacity-70">Qari: {qariName}</p>
            )}
            {audioError && (
              <p className="mt-1 text-[11px] text-rose-600">
                Audio gagal dimuat. Klik Putar atau periksa file musik.
              </p>
            )}
            {autoplayBlocked && !isPlaying && (
              <p className="mt-1 text-[11px] opacity-75">
                Browser menunda autoplay — ketuk piringan untuk memulai audio.
              </p>
            )}
            <div className="mt-3 flex items-center gap-2.5 border-t pt-3" style={{ borderColor: hexWithAlpha(textColor, 0.12) }}>
              <button
                type="button"
                onClick={() => setLocalVolume((v) => (v > 0 ? 0 : 0.65))}
                aria-label={localVolume > 0 ? "Bisukan" : "Nyalakan suara"}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                {localVolume > 0 ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={localVolume}
                onChange={(e) => setLocalVolume(Number(e.target.value))}
                aria-label="Volume musik latar"
                className="h-1 w-full cursor-pointer"
                style={{ accentColor }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-label="Pengaturan musik"
          aria-expanded={expanded}
          className="flex h-8 items-center gap-1.5 px-2.5 text-[10px] font-medium uppercase tracking-[0.18em] backdrop-blur-md cursor-pointer transition-opacity hover:opacity-100"
          style={{
            backgroundColor: hexWithAlpha(surfaceColor, 0.88),
            color: textColor,
            border: `1px solid ${hexWithAlpha(textColor, 0.14)}`,
            opacity: expanded ? 1 : 0.85,
          }}
        >
          <SlidersHorizontal className="h-3 w-3" />
          <span className="hidden sm:inline max-w-[120px] truncate">{statusLabel}</span>
        </button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          transition={{ duration: 0.3, ease: editorialEase }}
          onClick={togglePlay}
          aria-label={isPlaying ? "Jeda musik latar" : "Putar musik latar"}
          aria-pressed={isPlaying}
          className="relative h-12 w-12 shrink-0 cursor-pointer"
        >
          {/* Spinning record */}
          <span
            className="ea-vinyl ea-vinyl-grooves absolute inset-0 rounded-full"
            data-playing={isPlaying ? "true" : "false"}
            style={{ boxShadow: "0 10px 24px -12px rgba(15, 13, 11, 0.55)" }}
            aria-hidden="true"
          >
            <span
              className="absolute left-1/2 top-1/2 h-[38%] w-[38%] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ backgroundColor: accentColor }}
            >
              <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#141312]" />
              <span className="absolute left-[18%] top-[22%] h-[2px] w-[30%] rounded-full bg-white/45" />
            </span>
          </span>
          {/* Tonearm: rests off the record while paused, drops on while playing */}
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute -right-1 -top-1 h-6 w-6 origin-[80%_15%] transition-transform duration-700"
            style={{
              transform: isPlaying ? "rotate(18deg)" : "rotate(-8deg)",
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            aria-hidden="true"
          >
            <circle cx="19" cy="4" r="2.2" fill={surfaceColor} stroke={textColor} strokeOpacity="0.35" strokeWidth="1" />
            <path d="M19 4 L12 17 L9.5 18.5" fill="none" stroke={textColor} strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          {!isPlaying && (
            <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
              <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" style={{ color: suggestReadableTextColor(accentColor) }} />
            </span>
          )}
        </motion.button>
      </div>
    </motion.div>
  );
}
