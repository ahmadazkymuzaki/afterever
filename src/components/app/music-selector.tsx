"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Music,
  Pause,
  Play,
  Sparkles,
  Trash2,
  Upload,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AmbientMusicSynth } from "@/lib/invitations/ambient-synth";
import {
  EVERAFTER_ORIGINAL_TRACKS,
  QURAN_RECITATION_VERSES,
  ROMANTIC_INDONESIAN_INSPIRATION,
  isValidQuranAudioUrl,
} from "@/lib/invitations/music-library";
import { isValidLibraryMusicUrl } from "@/lib/invitations/templates-registry";
import type { MusicModeType, QuranVerseId } from "@/lib/invitations/types";

export interface MusicSelectorChange {
  musicMode: MusicModeType;
  musicUrl: string | null;
  musicTitle: string | null;
  enableMusic: boolean;
  quranVerseId?: QuranVerseId;
  musicAutoplayAfterOpen: boolean;
  musicStartSeconds: number;
  musicLoop: boolean;
  musicRightsConfirmed: boolean;
  musicVolume: number;
}

interface MusicSelectorProps {
  musicMode: MusicModeType;
  musicUrl: string | null;
  musicTitle: string | null;
  enableMusic: boolean;
  quranVerseId?: QuranVerseId;
  musicAutoplayAfterOpen: boolean;
  musicStartSeconds: number;
  musicLoop: boolean;
  musicRightsConfirmed: boolean;
  musicVolume: number;
  onChange: (next: MusicSelectorChange) => void;
}

const ACCEPTED_AUDIO_EXTENSIONS = [".mp3", ".m4a", ".aac", ".wav", ".ogg"];
const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024;

export function MusicSelector({
  musicMode,
  musicUrl,
  musicTitle,
  enableMusic,
  quranVerseId,
  musicAutoplayAfterOpen,
  musicStartSeconds,
  musicLoop,
  musicRightsConfirmed,
  musicVolume,
  onChange,
}: MusicSelectorProps) {
  const [activeTab, setActiveTab] = useState<MusicModeType>(
    !enableMusic ? "none" : musicMode
  );
  const [moodFilter, setMoodFilter] = useState<string>("ALL");
  const [auditionUrl, setAuditionUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadDurationSec, setUploadDurationSec] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const synthRef = useRef<AmbientMusicSynth | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActiveTab(!enableMusic ? "none" : musicMode);
  }, [enableMusic, musicMode]);

  useEffect(() => {
    return () => {
      synthRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  function stopPreview() {
    synthRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setAuditionUrl(null);
  }

  function togglePreview(url: string, isSynth: boolean, startAt = 0) {
    if (auditionUrl === url) {
      stopPreview();
      return;
    }

    stopPreview();

    if (isSynth) {
      if (!synthRef.current) {
        synthRef.current = new AmbientMusicSynth();
      }
      const ok = synthRef.current.play(url, musicVolume);
      if (ok) {
        setAuditionUrl(url);
      } else {
        toast.error("Browser memblokir preview Web Audio.");
      }
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setAuditionUrl(null);
    }
    audioRef.current.src = url;
    audioRef.current.volume = musicVolume;
    audioRef.current.onloadedmetadata = () => {
      if (Number.isFinite(audioRef.current?.duration)) {
        setUploadDurationSec(Math.round(audioRef.current!.duration));
      }
      if (startAt > 0 && audioRef.current) {
        try {
          audioRef.current.currentTime = startAt;
        } catch {
          // Ignore seek errors on streaming metadata
        }
      }
    };
    audioRef.current
      .play()
      .then(() => setAuditionUrl(url))
      .catch(() => {
        setAuditionUrl(null);
        toast.error("Preview audio tidak dapat diputar saat ini.");
      });
  }

  function emit(patch: Partial<MusicSelectorChange>) {
    onChange({
      musicMode,
      musicUrl,
      musicTitle,
      enableMusic,
      quranVerseId,
      musicAutoplayAfterOpen,
      musicStartSeconds,
      musicLoop,
      musicRightsConfirmed,
      musicVolume,
      ...patch,
    });
  }

  async function handleUploadAudio(file: File) {
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ACCEPTED_AUDIO_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext)
    );
    if (!hasAllowedExt) {
      setUploadError(
        "Format file tidak didukung. Gunakan MP3, M4A, AAC, WAV, atau OGG."
      );
      return;
    }
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setUploadError("Ukuran file audio maksimal 10 MB.");
      return;
    }
    if (!musicRightsConfirmed) {
      setUploadError(
        "Centang konfirmasi hak guna audio terlebih dahulu sebelum mengunggah."
      );
      return;
    }

    setUploadError(null);
    setUploading(true);
    setUploadProgress(15);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("module", "INVITATION");
      formData.append("isPublic", "false");

      const resData = await new Promise<{ url: string; fileName: string }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", "/api/files/upload", true);
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              setUploadProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 90)));
            }
          };
          xhr.onload = () => {
            try {
              const parsed = JSON.parse(xhr.responseText || "{}");
              if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
                resolve({ url: parsed.url, fileName: parsed.fileName || file.name });
              } else {
                reject(new Error(parsed.error || "Upload audio gagal."));
              }
            } catch {
              reject(new Error("Respons upload tidak valid."));
            }
          };
          xhr.onerror = () => reject(new Error("Koneksi gagal saat mengunggah."));
          xhr.send(formData);
        }
      );

      setUploadProgress(100);
      emit({
        musicMode: "upload",
        musicUrl: resData.url,
        musicTitle: resData.fileName.replace(/\.[^.]+$/, ""),
        enableMusic: true,
        quranVerseId: undefined,
      });
      toast.success("Audio pribadi berhasil diunggah ke storage privat workspace.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload audio gagal.";
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  const moodCategories = [
    "ALL",
    "Romantic",
    "Acoustic",
    "Instrumental",
    "Soft",
    "Ambient Nature",
    "Islamic",
  ];
  const filteredTracks = EVERAFTER_ORIGINAL_TRACKS.filter((t) =>
    moodFilter === "ALL" ? true : t.filterTags.includes(moodFilter as never)
  );
  const filteredInspiration = ROMANTIC_INDONESIAN_INSPIRATION.filter((s) =>
    moodFilter === "ALL" ? true : s.filterTags.includes(moodFilter as never)
  );

  const isCustomUploadedAudio =
    Boolean(musicUrl) &&
    !isValidLibraryMusicUrl(musicUrl) &&
    !isValidQuranAudioUrl(musicUrl);

  return (
    <div className="space-y-4">
      {/* 4 Tabs */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {(
          [
            { id: "library", label: "Romantic ID", icon: Music },
            { id: "quran", label: "Al-Qur'an", icon: BookOpen },
            { id: "upload", label: "Upload Musik", icon: Upload },
            { id: "none", label: "Tanpa Musik", icon: VolumeX },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                stopPreview();
                setActiveTab(tab.id);
                if (tab.id === "none") {
                  emit({
                    musicMode: "none",
                    enableMusic: false,
                  });
                }
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-all cursor-pointer ${
                active
                  ? "border-[#5C7C67] bg-[#5C7C67] text-white"
                  : "border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421] hover:border-[#5C7C67]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ROMANTIC INDONESIA + BUILT-IN LIBRARY */}
      {activeTab === "library" && (
        <div className="space-y-3">
          {/* Mood Filter Pills */}
          <div className="flex flex-wrap gap-1">
            {moodCategories.map((mood) => (
              <button
                key={mood}
                type="button"
                onClick={() => setMoodFilter(mood)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                  moodFilter === mood
                    ? "bg-[#1F2421] text-white"
                    : "bg-[#F3EFEA] text-[#647068] hover:text-[#1F2421]"
                }`}
              >
                {mood === "ALL" ? "Semua Mood" : mood}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {filteredTracks.map((track) => {
              const selected = musicMode === "library" && musicUrl === track.url && enableMusic;
              const playing = auditionUrl === track.url;
              return (
                <div
                  key={track.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                    selected
                      ? "border-[#5C7C67] bg-[#EBF1EC]/50"
                      : "border-[#E8DFD3] bg-white"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => togglePreview(track.url, true)}
                      aria-label={playing ? "Hentikan preview" : "Putar preview"}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#5C7C67] text-white cursor-pointer"
                    >
                      {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                    </button>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1F2421]">{track.title}</p>
                      <p className="truncate text-[10px] text-[#647068]">
                        {track.mood} • {track.durationLabel}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      emit({
                        musicMode: "library",
                        musicUrl: track.url,
                        musicTitle: track.title,
                        enableMusic: true,
                        quranVerseId: undefined,
                      })
                    }
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      selected
                        ? "bg-[#1F2421] text-white"
                        : "bg-[#F3EFEA] text-[#1F2421] hover:bg-[#E8DFD3]"
                    }`}
                  >
                    {selected ? "Dipilih" : "Pilih"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Honest Inspiration-Only Indonesian Songs (Zero unauthorized MP3 bundling) */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
            <div className="flex items-start gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
              <div className="text-[11px] text-amber-950">
                <p className="font-semibold">
                  Inspirasi Lagu Romantis Indonesia (Metadata Resmi — Non-Bundled)
                </p>
                <p className="opacity-85">
                  Demi kepatuhan hak cipta, lagu komersial hanya ditampilkan sebagai referensi resmi. Jika Anda memiliki file berlisensi pribadi, unggah pada tab <strong>Upload Musik</strong>.
                </p>
              </div>
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {filteredInspiration.map((song) => (
                <div
                  key={song.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white/90 p-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1F2421]">
                      {song.title} — {song.artist}
                    </p>
                    <p className="truncate text-[10px] text-[#647068]">
                      Mood: {song.mood} • {song.licenseNote}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <a
                      href={song.officialSpotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 rounded-md border border-[#E8DFD3] px-1.5 py-0.5 text-[10px] font-medium text-[#1F2421] hover:bg-[#FAF8F5]"
                    >
                      Spotify <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    <a
                      href={song.officialYouTubeMusicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 rounded-md border border-[#E8DFD3] px-1.5 py-0.5 text-[10px] font-medium text-[#1F2421] hover:bg-[#FAF8F5]"
                    >
                      YT <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QURAN RECITATION (ISLAMIC WEDDING MODE) */}
      {activeTab === "quran" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] text-emerald-950">
            <p className="font-semibold">Mode Undangan Islami — Lantunan Al-Qur&rsquo;an</p>
            <p className="opacity-85">
              Ayat dibacakan utuh tanpa musik instrumental campuran dan default loop dimatikan agar khidmat.
            </p>
          </div>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {QURAN_RECITATION_VERSES.map((verse) => {
              const selected =
                musicMode === "quran" &&
                enableMusic &&
                (quranVerseId === verse.id || musicUrl === verse.audioUrl);
              const playing = auditionUrl === verse.audioUrl;
              return (
                <div
                  key={verse.id}
                  className={`rounded-2xl border p-3 text-xs space-y-2 ${
                    selected
                      ? "border-[#5C7C67] bg-[#EBF1EC]/50"
                      : "border-[#E8DFD3] bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#1F2421]">{verse.surahName}</p>
                      <p className="text-[10px] text-[#647068]">
                        Qari: {verse.qariName} • {verse.durationLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => togglePreview(verse.audioUrl, false)}
                        aria-label={playing ? "Hentikan murotal" : "Preview murotal"}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#5C7C67] text-white cursor-pointer"
                      >
                        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          emit({
                            musicMode: "quran",
                            quranVerseId: verse.id,
                            musicUrl: verse.audioUrl,
                            musicTitle: `${verse.surahName} (${verse.qariName})`,
                            enableMusic: true,
                            musicLoop: verse.defaultLoop,
                          })
                        }
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          selected
                            ? "bg-[#1F2421] text-white"
                            : "bg-[#F3EFEA] text-[#1F2421] hover:bg-[#E8DFD3]"
                        }`}
                      >
                        {selected ? "Dipilih" : "Pilih Ayat"}
                      </button>
                    </div>
                  </div>
                  <p dir="rtl" lang="ar" className="text-right text-sm leading-relaxed text-[#1F2421]">
                    {verse.arabicText}
                  </p>
                  <p className="text-[11px] italic text-[#647068]">{verse.indonesianTranslation}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: UPLOAD MUSIK PRIBADI */}
      {activeTab === "upload" && (
        <div className="space-y-3 text-xs">
          <label className="flex items-start gap-2 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={musicRightsConfirmed}
              onChange={(e) => emit({ musicRightsConfirmed: e.target.checked })}
              className="mt-0.5 accent-[#5C7C67]"
            />
            <span className="text-[11px] text-[#1F2421]">
              Saya menyatakan memiliki izin atau hak guna pribadi atas file audio yang diunggah. Audio disimpan privat per-workspace (maks. 10 MB, format MP3/M4A/AAC/WAV/OGG).
            </span>
          </label>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleUploadAudio(file);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
              dragActive
                ? "border-[#5C7C67] bg-[#EBF1EC]/50"
                : "border-[#D8CEC0] bg-[#FAF8F5]"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.m4a,.aac,.wav,.ogg,audio/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUploadAudio(file);
                e.target.value = "";
              }}
              className="hidden"
            />
            <Upload className="mx-auto h-6 w-6 text-[#5C7C67]" />
            <p className="mt-2 font-semibold text-[#1F2421]">
              Tarik &amp; lepas file audio atau pilih dari perangkat
            </p>
            <p className="mt-0.5 text-[11px] text-[#647068]">
              MP3, M4A/AAC, WAV, OGG • Maks. 10 MB
            </p>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 rounded-xl bg-[#5C7C67] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {uploading ? `Mengunggah ${uploadProgress}%...` : isCustomUploadedAudio ? "Ganti File Audio" : "Pilih File Audio"}
            </button>
            {uploadError && (
              <p className="mt-2 text-[11px] font-medium text-rose-600">{uploadError}</p>
            )}
          </div>

          {isCustomUploadedAudio && musicUrl && (
            <div className="rounded-2xl border border-[#5C7C67] bg-[#EBF1EC]/40 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold text-[#1F2421] truncate">
                    <CheckCircle2 className="h-4 w-4 text-[#5C7C67] shrink-0" />
                    {musicTitle || "Audio Pribadi"}
                  </p>
                  <p className="text-[10px] text-[#647068]">
                    Storage Privat Workspace {uploadDurationSec ? `• Durasi ~${uploadDurationSec} dtk` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => togglePreview(musicUrl, false, musicStartSeconds)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#5C7C67] text-white cursor-pointer"
                    aria-label="Preview audio unggahan"
                  >
                    {auditionUrl === musicUrl ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopPreview();
                      emit({
                        musicMode: "none",
                        musicUrl: null,
                        musicTitle: null,
                        enableMusic: false,
                      });
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 cursor-pointer"
                    aria-label="Hapus audio"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: TANPA MUSIK */}
      {activeTab === "none" && (
        <div className="rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-4 text-center text-xs text-[#647068]">
          <VolumeX className="mx-auto h-6 w-6 opacity-70" />
          <p className="mt-2 font-semibold text-[#1F2421]">Mode Hening (Tanpa Musik)</p>
          <p className="mt-1">
            Undangan dibuka tanpa audio latar. Cocok untuk tampilan sunyi atau khidmat.
          </p>
        </div>
      )}

      {/* SHARED PLAYBACK CONTROLS */}
      {activeTab !== "none" && (
        <div className="space-y-3 border-t border-[#EFEAE2] pt-3 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-[#1F2421]">Auto-Play setelah &ldquo;Buka Undangan&rdquo;</p>
              <p className="text-[10px] text-[#647068]">Menghormati aturan browser autoplay.</p>
            </div>
            <Switch
              checked={musicAutoplayAfterOpen}
              onCheckedChange={(v) => emit({ musicAutoplayAfterOpen: v })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-[#1F2421]">Putar Berulang (Loop)</p>
              <p className="text-[10px] text-[#647068]">Disarankan mati untuk murotal Al-Qur&rsquo;an.</p>
            </div>
            <Switch
              checked={musicLoop}
              onCheckedChange={(v) => emit({ musicLoop: v })}
            />
          </div>

          {activeTab === "upload" && (
            <div className="flex items-center justify-between gap-3">
              <Label className="text-xs">Mulai dari Detik ke-</Label>
              <input
                type="number"
                min={0}
                max={600}
                value={musicStartSeconds}
                onChange={(e) =>
                  emit({
                    musicStartSeconds: Math.max(0, Math.min(600, Number(e.target.value) || 0)),
                  })
                }
                className="h-8 w-20 rounded-lg border border-[#E8DFD3] bg-white px-2 text-right text-xs"
              />
            </div>
          )}

          <div className="space-y-1">
            <div className="flex justify-between">
              <Label className="text-xs">Volume Bawaan</Label>
              <span>{Math.round(musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={musicVolume}
              onChange={(e) => {
                const vol = Number(e.target.value);
                synthRef.current?.setVolume(vol);
                if (audioRef.current) audioRef.current.volume = vol;
                emit({ musicVolume: vol });
              }}
              className="w-full accent-[#5C7C67]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
