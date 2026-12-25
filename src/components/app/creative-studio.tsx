"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Box,
  CheckCircle2,
  Eye,
  Monitor,
  Music,
  Palette,
  Redo2,
  RotateCcw,
  Save,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { FileUploadField } from "@/components/ui/file-upload";
import { StudioMotionPanel } from "@/components/app/studio-motion-panel";
import { MusicSelector } from "@/components/app/music-selector";
import { InvitationRenderer } from "@/components/invitations/invitation-renderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ROYAL_WEDDING_MANSION_ROOMS } from "@/lib/invitations/experience-3d/RoomNavigation";
import {
  CATEGORY_DEFAULT_MOTION_PRESET,
  MOTION_PRESETS,
} from "@/lib/invitations/motion-engine";
import { NATURE_EDITORIAL_PRESETS } from "@/lib/invitations/templates-adventure-20";
import {
  OPENING_LABELS,
  STUDIO_COLOR_PRESETS,
  STUDIO_FONT_PAIRINGS,
} from "@/lib/invitations/templates-registry";
import {
  ALL_MANSION_ROOMS,
  DEFAULT_EXPERIENCE_3D_CONFIG,
  DEFAULT_SECTION_ORDER,
  getContrastRatio,
  suggestReadableTextColor,
  type Experience3DStudioConfig,
  type GalleryAnimationType,
  type GraphicsQualityPreset,
  type InvitationRenderData,
  type MansionDecorPreset,
  type MansionRoomId,
  type MotionPresetId,
  type OpeningAnimationType,
  type ScrollRevealType,
  type SectionTransitionType,
  type ShadowIntensity,
  type StudioCustomization,
  type StudioSectionKey,
  type TemplateDefinition,
  type TextAnimationType,
} from "@/lib/invitations/types";

export interface StudioSettingsState {
  primaryColor: string;
  backgroundColor: string;
  fontHeading: string;
  fontBody: string;
  showCountdown: boolean;
  showGallery: boolean;
  showLoveStory: boolean;
  showDigitalGift: boolean;
  showRsvp: boolean;
  showGuestbook: boolean;
  enableMusic: boolean;
}

interface StudioSnapshot {
  settings: StudioSettingsState;
  studioConfig: StudioCustomization;
  musicUrl: string | null;
  musicTitle: string | null;
}

const SECTION_LABELS: Record<StudioSectionKey, string> = {
  hero: "Hero & Pengalaman Interaktif",
  greeting: "Salam Pembuka",
  couple: "Profil Pasangan",
  loveStory: "Kisah Cinta",
  countdown: "Hitung Mundur & Kalender",
  events: "Akad, Resepsi & Google Maps",
  gallery: "Galeri Foto",
  rsvp: "Form RSVP",
  guestbook: "Buku Tamu & Ucapan",
  gift: "Digital Gift & QRIS",
  liveStream: "Live Streaming",
  closing: "Penutup & Tiket QR",
};

interface CreativeStudioProps {
  template: TemplateDefinition;
  renderData: InvitationRenderData;
  settings: StudioSettingsState;
  studioConfig: StudioCustomization;
  musicUrl: string | null;
  musicTitle: string | null;
  identityFields?: {
    partner1FullName: string;
    partner2FullName: string;
    coverImageUrl: string | null;
    partner1PhotoUrl: string | null;
    partner2PhotoUrl: string | null;
  };
  onUpdateIdentityFields?: (partial: {
    partner1FullName?: string;
    partner2FullName?: string;
    coverImageUrl?: string | null;
    partner1PhotoUrl?: string | null;
    partner2PhotoUrl?: string | null;
  }) => void;
  saving: boolean;
  onUpdateState: (next: StudioSnapshot) => void;
  onSave: () => Promise<void> | void;
}

export function CreativeStudio({
  template,
  renderData,
  settings,
  studioConfig,
  musicUrl,
  musicTitle,
  identityFields,
  onUpdateIdentityFields,
  saving,
  onUpdateState,
  onSave,
}: CreativeStudioProps) {
  const is3DTemplate = template.experienceMode === "3d-world";
  const [activePanel, setActivePanel] = useState<
    "colors" | "fonts" | "opening" | "music" | "sections" | "world3d"
  >(is3DTemplate ? "world3d" : "colors");
  const [viewport, setViewport] = useState<"mobile" | "tablet" | "desktop">("mobile");
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [openingResetKey, setOpeningResetKey] = useState(0);
  const [motionReplayKey, setMotionReplayKey] = useState(0);
  const [previewForce2d, setPreviewForce2d] = useState(false);

  // Undo / Redo stack
  const [undoStack, setUndoStack] = useState<StudioSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<StudioSnapshot[]>([]);

  const currentSnapshot: StudioSnapshot = useMemo(
    () => ({
      settings,
      studioConfig,
      musicUrl,
      musicTitle,
    }),
    [settings, studioConfig, musicUrl, musicTitle]
  );

  function commitChange(partial: Partial<StudioSnapshot>) {
    setUndoStack((prev) => [...prev.slice(-19), currentSnapshot]);
    setRedoStack([]);
    onUpdateState({
      settings: partial.settings ?? settings,
      studioConfig: partial.studioConfig ?? studioConfig,
      musicUrl: partial.musicUrl !== undefined ? partial.musicUrl : musicUrl,
      musicTitle: partial.musicTitle !== undefined ? partial.musicTitle : musicTitle,
    });
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1]!;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, currentSnapshot]);
    onUpdateState(prev);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1]!;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, currentSnapshot]);
    onUpdateState(next);
  }

  function handleResetToTemplateDefaults() {
    commitChange({
      settings: {
        ...settings,
        primaryColor: template.palette.primary,
        backgroundColor: template.palette.background,
        fontHeading: template.typography.headingFont,
        fontBody: template.typography.bodyFont,
      },
      studioConfig: {
        ...studioConfig,
        secondaryColor: template.palette.secondary,
        textColor: template.palette.text,
        buttonColor: template.palette.buttonBg,
        openingStyle: template.openingType,
        decorationStyle: "balanced",
        overlayOpacity: template.isDark ? 0.55 : 0.38,
        sectionOrder: [...DEFAULT_SECTION_ORDER],
      },
    });
    setOpeningResetKey((k) => k + 1);
  }

  const effectiveTextColor =
    studioConfig.textColor || suggestReadableTextColor(settings.backgroundColor);
  const contrastRatio = getContrastRatio(effectiveTextColor, settings.backgroundColor);
  const contrastHealthy = contrastRatio >= 4.5;

  function moveSection(index: number, direction: -1 | 1) {
    const order = [...studioConfig.sectionOrder];
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const tmp = order[index]!;
    order[index] = order[target]!;
    order[target] = tmp;
    commitChange({ studioConfig: { ...studioConfig, sectionOrder: order } });
  }

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8DFD3] bg-white p-3.5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF1EC] text-[#476251]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#1F2421]">
              EverAfter Creative Studio — {template.name}
            </h2>
            <p className="text-[11px] text-[#647068]">
              Kustomisasi warna, tipografi, animasi opening, musik latar, dan urutan seksi secara real-time.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Urungkan (Undo)"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Ulangi (Redo)"
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Redo</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleResetToTemplateDefaults}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset Default</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setFullPreviewOpen(true)}>
            <Eye className="h-3.5 w-3.5" />
            Preview Penuh
          </Button>
          <Button size="sm" isLoading={saving} onClick={onSave}>
            <Save className="h-3.5 w-3.5" />
            Simpan Perubahan
          </Button>
        </div>
      </div>

      {/* Split-Screen Studio Workspace */}
      <div className="grid gap-5 lg:grid-cols-[420px_1fr] items-start">
        {/* LEFT PANEL: CUSTOMIZATION CONTROLS */}
        <div className="rounded-3xl border border-[#E8DFD3] bg-white p-4 shadow-xs space-y-4">
          <div className={`grid gap-1 rounded-2xl bg-[#F3EFEA] p-1 ${is3DTemplate ? "grid-cols-6" : "grid-cols-5"}`}>
            {[
              ...(is3DTemplate ? [{ id: "world3d", label: "3D", icon: Box }] : []),
              { id: "colors", label: "Warna", icon: Palette },
              { id: "fonts", label: "Font", icon: Type },
              { id: "opening", label: "Motion", icon: Sparkles },
              { id: "music", label: "Musik", icon: Music },
              { id: "sections", label: "Bagian", icon: Sliders },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activePanel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePanel(tab.id as typeof activePanel)}
                  className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold cursor-pointer transition-all ${active ? "bg-white text-[#1F2421] shadow-xs" : "text-[#647068] hover:text-[#1F2421]"
                    }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* PANEL 1: COLORS & WCAG CHECK */}
          {activePanel === "colors" && (
            <div className="space-y-4">
              {/* Contrast Ratio Health */}
              <div
                className={`flex items-center justify-between gap-2 rounded-2xl border p-3 text-xs ${contrastHealthy
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                    : "border-amber-300 bg-amber-50 text-amber-900"
                  }`}
              >
                <div className="flex items-center gap-2">
                  {contrastHealthy ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  )}
                  <span>
                    Kontras Teks: <strong>{contrastRatio}:1</strong>{" "}
                    {contrastHealthy ? "(WCAG AA Terbaca Baik)" : "(Terlalu Rendah)"}
                  </span>
                </div>
                {!contrastHealthy && (
                  <button
                    type="button"
                    onClick={() =>
                      commitChange({
                        studioConfig: {
                          ...studioConfig,
                          textColor: suggestReadableTextColor(settings.backgroundColor),
                        },
                      })
                    }
                    className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Perbaiki
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Warna Utama (Primary)</Label>
                  <Input
                    type="color"
                    value={settings.primaryColor}
                    onChange={(e) =>
                      commitChange({
                        settings: { ...settings, primaryColor: e.target.value },
                        studioConfig: { ...studioConfig, buttonColor: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Warna Latar (Background)</Label>
                  <Input
                    type="color"
                    value={settings.backgroundColor}
                    onChange={(e) =>
                      commitChange({
                        settings: { ...settings, backgroundColor: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Warna Sekunder</Label>
                  <Input
                    type="color"
                    value={studioConfig.secondaryColor || template.palette.secondary}
                    onChange={(e) =>
                      commitChange({
                        studioConfig: { ...studioConfig, secondaryColor: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Warna Teks</Label>
                  <Input
                    type="color"
                    value={effectiveTextColor}
                    onChange={(e) =>
                      commitChange({
                        studioConfig: { ...studioConfig, textColor: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <Label className="text-xs">Warna Tombol Aksi (CTA)</Label>
                  <Input
                    type="color"
                    value={studioConfig.buttonColor || settings.primaryColor}
                    onChange={(e) =>
                      commitChange({
                        studioConfig: { ...studioConfig, buttonColor: e.target.value },
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs mb-2 block">Preset Palet Kurasi</Label>
                <div className="grid grid-cols-2 gap-2">
                  {STUDIO_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        commitChange({
                          settings: {
                            ...settings,
                            primaryColor: preset.primaryColor,
                            backgroundColor: preset.backgroundColor,
                          },
                          studioConfig: {
                            ...studioConfig,
                            secondaryColor: preset.secondaryColor,
                            textColor: preset.textColor,
                            buttonColor: preset.buttonColor,
                          },
                        })
                      }
                      className="flex items-center gap-2 rounded-xl border border-[#E8DFD3] p-2 text-left text-[11px] hover:border-[#5C7C67] cursor-pointer"
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-black/10"
                        style={{ backgroundColor: preset.backgroundColor }}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: preset.primaryColor }}
                        />
                      </span>
                      <span className="truncate font-medium text-[#1F2421]">{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-xs mb-2 block">Preset Luxury Editorial &amp; Nature</Label>
                <div className="space-y-1.5">
                  {NATURE_EDITORIAL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        commitChange({
                          settings: {
                            ...settings,
                            primaryColor: preset.primaryColor,
                            backgroundColor: preset.backgroundColor,
                            fontHeading: preset.fontHeading,
                            fontBody: preset.fontBody,
                          },
                          studioConfig: {
                            ...studioConfig,
                            secondaryColor: preset.secondaryColor,
                            textColor: preset.textColor,
                            buttonColor: preset.buttonColor,
                            shadowIntensity: preset.shadowIntensity,
                            openingStyle: preset.openingStyle,
                          },
                        })
                      }
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-2.5 py-2 text-left text-[11px] hover:border-[#5C7C67] cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-black/10"
                          style={{ backgroundColor: preset.backgroundColor }}
                        >
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: preset.primaryColor }} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#1F2421]">{preset.name}</p>
                          <p className="truncate text-[10px] text-[#647068]">{preset.subtitle}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] font-semibold text-[#5C7C67]">Terapkan</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PANEL 2: TYPOGRAPHY */}
          {activePanel === "fonts" && (
            <div className="space-y-3">
              <p className="text-xs text-[#647068]">
                Pilih kombinasi font judul (Heading) &amp; isi (Body) yang terpasang otomatis di undangan publik:
              </p>
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {STUDIO_FONT_PAIRINGS.map((pair) => {
                  const selected =
                    settings.fontHeading === pair.headingFont &&
                    settings.fontBody === pair.bodyFont;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      onClick={() =>
                        commitChange({
                          settings: {
                            ...settings,
                            fontHeading: pair.headingFont,
                            fontBody: pair.bodyFont,
                          },
                        })
                      }
                      className={`w-full rounded-2xl border p-3 text-left transition-all cursor-pointer ${selected
                          ? "border-[#5C7C67] bg-[#EBF1EC]/50 ring-1 ring-[#5C7C67]"
                          : "border-[#E8DFD3] hover:border-[#5C7C67]"
                        }`}
                    >
                      <p className="text-xs font-semibold text-[#1F2421]">{pair.label}</p>
                      <p className="text-[11px] text-[#647068]">{pair.character}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PANEL 3: MOTION & OPENING */}
          {activePanel === "opening" && (
            <div className="space-y-4 text-xs">
              {/* 10 Motion Presets + Preview Animasi */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Motion Preset (10 Gaya)</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setOpeningResetKey((k) => k + 1);
                      setMotionReplayKey((k) => k + 1);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#EBF1EC] px-2.5 py-1 text-[11px] font-semibold text-[#476251] hover:bg-[#DCE7DF] cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Preview Animasi
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(MOTION_PRESETS) as MotionPresetId[]).map((presetKey) => {
                    const currentPreset =
                      studioConfig.motionPreset ??
                      template.motionPreset ??
                      CATEGORY_DEFAULT_MOTION_PRESET[template.categoryId];
                    const active = currentPreset === presetKey;
                    const meta = MOTION_PRESETS[presetKey];
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => {
                          commitChange({
                            studioConfig: {
                              ...studioConfig,
                              motionPreset: presetKey,
                              scrollAnimation: undefined,
                              textAnimation: undefined,
                              galleryAnimation: undefined,
                            },
                          });
                          setMotionReplayKey((k) => k + 1);
                        }}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${active
                            ? "border-[#5C7C67] bg-[#5C7C67] text-white"
                            : "border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421] hover:border-[#5C7C67]"
                          }`}
                      >
                        <p className="font-semibold truncate">{meta.label}</p>
                        <p className={`text-[10px] truncate ${active ? "text-white/80" : "text-[#647068]"}`}>
                          {presetKey}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Gaya Animasi Opening (20 Pilihan)</Label>
                <select
                  value={studioConfig.openingStyle || template.openingType}
                  onChange={(e) => {
                    commitChange({
                      studioConfig: {
                        ...studioConfig,
                        openingStyle: e.target.value as OpeningAnimationType,
                      },
                    });
                    setOpeningResetKey((k) => k + 1);
                  }}
                  className="h-10 w-full rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3 text-xs outline-none"
                >
                  {(Object.keys(OPENING_LABELS) as OpeningAnimationType[]).map((key) => (
                    <option key={key} value={key}>
                      {OPENING_LABELS[key].label} — {OPENING_LABELS[key].description}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Tingkat Ornamen &amp; Dekorasi</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "minimal", label: "Minimal" },
                      { id: "balanced", label: "Seimbang" },
                      { id: "ornate", label: "Ornate" },
                    ] as const
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() =>
                        commitChange({
                          studioConfig: { ...studioConfig, decorationStyle: lvl.id },
                        })
                      }
                      className={`h-9 rounded-xl font-semibold cursor-pointer ${studioConfig.decorationStyle === lvl.id
                          ? "bg-[#5C7C67] text-white"
                          : "border border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421]"
                        }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Intensitas Soft Shadow &amp; Depth</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "soft", label: "Lembut" },
                      { id: "balanced", label: "Seimbang" },
                      { id: "elevated", label: "Elevated" },
                    ] as const
                  ).map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() =>
                        commitChange({
                          studioConfig: {
                            ...studioConfig,
                            shadowIntensity: sh.id as ShadowIntensity,
                          },
                        })
                      }
                      className={`h-9 rounded-xl font-semibold cursor-pointer ${(studioConfig.shadowIntensity ?? "balanced") === sh.id
                          ? "bg-[#5C7C67] text-white"
                          : "border border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421]"
                        }`}
                    >
                      {sh.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Transisi Antar Bagian</Label>
                <select
                  value={studioConfig.sectionTransition || "fade-up"}
                  onChange={(e) =>
                    commitChange({
                      studioConfig: {
                        ...studioConfig,
                        sectionTransition: e.target.value as SectionTransitionType,
                      },
                    })
                  }
                  className="h-9 w-full rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3 text-xs outline-none"
                >
                  <option value="fade-up">Fade Up Editorial (Alami)</option>
                  <option value="editorial-reveal">Editorial Reveal (Halus)</option>
                  <option value="cinematic-zoom">Cinematic Depth Zoom</option>
                  <option value="curtain-slide">Curtain Slide Minimal</option>
                </select>
              </div>

              {/* Granular Motion Controls: Scroll, Text, Gallery, Parallax, Reduced Motion */}
              <div className="grid grid-cols-1 gap-3 border-t border-[#EFEAE2] pt-3">
                <div className="space-y-1">
                  <Label className="text-xs">Scroll Animation (Semua Seksi)</Label>
                  <select
                    value={studioConfig.scrollAnimation || ""}
                    onChange={(e) => {
                      const val = e.target.value as ScrollRevealType | "";
                      commitChange({
                        studioConfig: {
                          ...studioConfig,
                          scrollAnimation: val ? val : undefined,
                        },
                      });
                      setMotionReplayKey((k) => k + 1);
                    }}
                    className="h-9 w-full rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3 text-xs outline-none"
                  >
                    <option value="">Otomatis Sesuai Motion Preset</option>
                    <option value="fade">Fade Reveal (Lembut)</option>
                    <option value="slide-up">Slide Up Reveal</option>
                    <option value="slide-side">Slide Side Reveal</option>
                    <option value="stagger">Staggered Reveal</option>
                    <option value="image-mask">Image Mask Reveal</option>
                    <option value="text-line">Text Line Reveal</option>
                    <option value="parallax">Parallax Depth Reveal</option>
                    <option value="scale">Scale In Reveal</option>
                    <option value="blur-focus">Blur to Focus</option>
                    <option value="timeline">Timeline Reveal</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Animasi Teks Hero</Label>
                    <select
                      value={studioConfig.textAnimation || ""}
                      onChange={(e) => {
                        const val = e.target.value as TextAnimationType | "";
                        commitChange({
                          studioConfig: {
                            ...studioConfig,
                            textAnimation: val ? val : undefined,
                          },
                        });
                        setMotionReplayKey((k) => k + 1);
                      }}
                      className="h-9 w-full rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-2.5 text-xs outline-none"
                    >
                      <option value="">Default Preset</option>
                      <option value="letter-reveal">Letter Reveal</option>
                      <option value="line-reveal">Line Reveal</option>
                      <option value="word-stagger">Word Stagger</option>
                      <option value="elegant-fade">Elegant Fade</option>
                      <option value="tracking-expand">Tracking Expand</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Animasi Galeri</Label>
                    <select
                      value={studioConfig.galleryAnimation || ""}
                      onChange={(e) => {
                        const val = e.target.value as GalleryAnimationType | "";
                        commitChange({
                          studioConfig: {
                            ...studioConfig,
                            galleryAnimation: val ? val : undefined,
                          },
                        });
                        setMotionReplayKey((k) => k + 1);
                      }}
                      className="h-9 w-full rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-2.5 text-xs outline-none"
                    >
                      <option value="">Default Preset</option>
                      <option value="masonry-stagger">Masonry Stagger</option>
                      <option value="mask-zoom">Mask &amp; Zoom</option>
                      <option value="polaroid-fan">Polaroid Fan</option>
                      <option value="film-glide">Film Glide</option>
                      <option value="clean-fade">Clean Fade</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#FAF8F5] p-3">
                  <div>
                    <p className="font-semibold text-[#1F2421]">Parallax Scroll</p>
                    <p className="text-[11px] text-[#647068]">
                      Aktifkan kedalaman latar &amp; foreground ringan saat scroll.
                    </p>
                  </div>
                  <Switch
                    checked={studioConfig.enableParallax ?? true}
                    onCheckedChange={(v) =>
                      commitChange({
                        studioConfig: { ...studioConfig, enableParallax: v },
                      })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Preferensi Reduced Motion</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "system", label: "Ikuti OS" },
                        { id: "always", label: "Minimalisir" },
                        { id: "off", label: "Penuh" },
                      ] as const
                    ).map((rm) => (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() =>
                          commitChange({
                            studioConfig: { ...studioConfig, reducedMotion: rm.id },
                          })
                        }
                        className={`h-8 rounded-xl font-semibold cursor-pointer ${(studioConfig.reducedMotion ?? "system") === rm.id
                            ? "bg-[#1F2421] text-white"
                            : "border border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421]"
                          }`}
                      >
                        {rm.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <StudioMotionPanel
                studioConfig={studioConfig}
                candidatePhotos={[
                  ...(renderData.coverImageUrl ? [renderData.coverImageUrl] : []),
                  ...renderData.media.map((m) => m.url),
                ]}
                onChange={(next) => commitChange({ studioConfig: next })}
              />

              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <Label className="text-xs">Opasitas Overlay Hero</Label>
                  <span>{Math.round(studioConfig.overlayOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={studioConfig.overlayOpacity}
                  onChange={(e) =>
                    commitChange({
                      studioConfig: {
                        ...studioConfig,
                        overlayOpacity: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[#5C7C67]"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#FAF8F5] p-3">
                <div>
                  <p className="font-semibold text-[#1F2421]">Pengalaman Interaktif Template</p>
                  <p className="text-[11px] text-[#647068]">
                    Aktifkan modul interaktif khas template ini (mis. Storybook, Village, Konstelasi)
                  </p>
                </div>
                <Switch
                  checked={studioConfig.enableInteractive}
                  onCheckedChange={(v) =>
                    commitChange({
                      studioConfig: { ...studioConfig, enableInteractive: v },
                    })
                  }
                />
              </div>
            </div>
          )}

          {/* PANEL 4: BACKGROUND MUSIC (LIBRARY, QURAN, UPLOAD, NONE) */}
          {activePanel === "music" && (
            <MusicSelector
              musicMode={studioConfig.musicMode ?? "library"}
              musicUrl={musicUrl}
              musicTitle={musicTitle}
              enableMusic={settings.enableMusic}
              quranVerseId={studioConfig.quranVerseId}
              musicAutoplayAfterOpen={studioConfig.musicAutoplayAfterOpen ?? true}
              musicStartSeconds={studioConfig.musicStartSeconds ?? 0}
              musicLoop={studioConfig.musicLoop ?? true}
              musicRightsConfirmed={studioConfig.musicRightsConfirmed ?? false}
              musicVolume={studioConfig.musicVolume}
              onChange={(next) =>
                commitChange({
                  musicUrl: next.musicUrl,
                  musicTitle: next.musicTitle,
                  settings: { ...settings, enableMusic: next.enableMusic },
                  studioConfig: {
                    ...studioConfig,
                    musicMode: next.musicMode,
                    quranVerseId: next.quranVerseId,
                    musicAutoplayAfterOpen: next.musicAutoplayAfterOpen,
                    musicStartSeconds: next.musicStartSeconds,
                    musicLoop: next.musicLoop,
                    musicRightsConfirmed: next.musicRightsConfirmed,
                    musicVolume: next.musicVolume,
                  },
                })
              }
            />
          )}

          {/* PANEL 5: GREETING, LIVESTREAM & SECTION ORDER */}
          {activePanel === "sections" && (
            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <Label className="text-xs">Sapaan Tamu (Prefix)</Label>
                <Input
                  value={studioConfig.guestGreetingPrefix}
                  onChange={(e) =>
                    commitChange({
                      studioConfig: {
                        ...studioConfig,
                        guestGreetingPrefix: e.target.value,
                      },
                    })
                  }
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Judul Salam Pembuka</Label>
                <Input
                  value={studioConfig.greetingTitle}
                  onChange={(e) =>
                    commitChange({
                      studioConfig: {
                        ...studioConfig,
                        greetingTitle: e.target.value,
                      },
                    })
                  }
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Teks Salam Pembuka</Label>
                <Textarea
                  rows={3}
                  value={studioConfig.greetingBody}
                  onChange={(e) =>
                    commitChange({
                      studioConfig: {
                        ...studioConfig,
                        greetingBody: e.target.value,
                      },
                    })
                  }
                />
              </div>

              <div className="space-y-1.5 border-t border-[#EFEAE2] pt-3">
                <Label className="text-xs">Link Live Streaming (Opsional, HTTPS)</Label>
                <Input
                  value={studioConfig.liveStreamUrl}
                  placeholder="https://youtube.com/live/..."
                  onChange={(e) =>
                    commitChange({
                      studioConfig: {
                        ...studioConfig,
                        liveStreamUrl: e.target.value,
                      },
                    })
                  }
                />
              </div>

              <div className="space-y-2 border-t border-[#EFEAE2] pt-3">
                <Label className="text-xs">Urutan Bagian &amp; Visibilitas</Label>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {studioConfig.sectionOrder.map((key, idx) => (
                    <div
                      key={key}
                      className="flex items-center justify-between rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] px-2.5 py-2"
                    >
                      <span className="font-medium text-[#1F2421]">
                        {idx + 1}. {SECTION_LABELS[key] || key}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          className="rounded p-1 hover:bg-[#E8DFD3] disabled:opacity-30 cursor-pointer"
                          aria-label="Naikkan"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === studioConfig.sectionOrder.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          className="rounded p-1 hover:bg-[#E8DFD3] disabled:opacity-30 cursor-pointer"
                          aria-label="Turunkan"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PANEL 6: 3D MANSION STUDIO EDITOR */}
          {activePanel === "world3d" && is3DTemplate && (() => {
            const exp3d: Experience3DStudioConfig = {
              ...DEFAULT_EXPERIENCE_3D_CONFIG,
              ...(studioConfig.experience3d ?? {}),
            };
            const update3d = (partial: Partial<Experience3DStudioConfig>) =>
              commitChange({
                studioConfig: {
                  ...studioConfig,
                  experience3d: { ...exp3d, ...partial },
                },
              });

            const toggleRoom = (roomId: MansionRoomId, checked: boolean) => {
              if (roomId === "grand-entrance" || roomId === "grand-lobby") return;
              const nextSet = new Set(exp3d.enabledRooms);
              if (checked) nextSet.add(roomId);
              else nextSet.delete(roomId);
              const nextEnabled = exp3d.roomOrder.filter((r) => nextSet.has(r));
              update3d({
                enabledRooms: nextEnabled,
                startRoom: nextSet.has(exp3d.startRoom) ? exp3d.startRoom : "grand-entrance",
              });
            };

            const moveRoomOrder = (idx: number, dir: -1 | 1) => {
              const target = idx + dir;
              if (target < 0 || target >= exp3d.roomOrder.length) return;
              const copy = [...exp3d.roomOrder];
              const tmp = copy[idx]!;
              copy[idx] = copy[target]!;
              copy[target] = tmp;
              update3d({
                roomOrder: copy,
                enabledRooms: copy.filter((r) => exp3d.enabledRooms.includes(r)),
              });
            };

            return (
              <div className="space-y-4 max-h-[580px] overflow-y-auto pr-1 text-xs">
                {/* General */}
                <div className="space-y-2.5 rounded-2xl border border-[#DFC99B] bg-[#FAF6EE]/70 p-3">
                  <p className="font-semibold text-[#8E6A2C] uppercase tracking-wider text-[10px]">
                    1. General &amp; Kualitas
                  </p>
                  <label className="flex items-center justify-between">
                    <span className="font-medium text-[#1F2421]">Aktifkan Pengalaman 3D Mansion</span>
                    <Switch
                      checked={exp3d.enabled}
                      onCheckedChange={(v) => update3d({ enabled: v })}
                    />
                  </label>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Kualitas Grafis Default</Label>
                    <select
                      value={exp3d.defaultQuality}
                      onChange={(e) =>
                        update3d({ defaultQuality: e.target.value as GraphicsQualityPreset })
                      }
                      className="h-9 w-full rounded-xl border border-[#E8DFD3] bg-white px-2.5 text-xs"
                    >
                      <option value="auto">Auto (Adaptif Perangkat)</option>
                      <option value="low">Low (Hemat Baterai / Entry-Level)</option>
                      <option value="medium">Medium (Seimbang — Direkomendasikan)</option>
                      <option value="high">High (Pencahayaan &amp; Bayangan Detail)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Teks Opening Mansion</Label>
                    <Input
                      value={exp3d.openingHeadline}
                      onChange={(e) => update3d({ openingHeadline: e.target.value })}
                      placeholder="Welcome to Our Royal Wedding Mansion"
                    />
                  </div>
                </div>

                {/* Appearance */}
                <div className="space-y-2.5 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-3">
                  <p className="font-semibold text-[#476251] uppercase tracking-wider text-[10px]">
                    2. Appearance &amp; Dekorasi Mansion
                  </p>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Tema Dekorasi Arsitektur</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "classic-ivory", label: "Classic Ivory" },
                          { id: "champagne-royale", label: "Champagne" },
                          { id: "blush-velvet", label: "Blush Velvet" },
                        ] as const
                      ).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => update3d({ decorPreset: d.id as MansionDecorPreset })}
                          className={`rounded-xl py-2 px-1.5 text-[11px] font-semibold cursor-pointer ${exp3d.decorPreset === d.id
                              ? "bg-[#9C752F] text-white"
                              : "border border-[#E8DFD3] bg-white text-[#544A3D]"
                            }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {identityFields && onUpdateIdentityFields && (
                    <div className="space-y-2 pt-1 border-t border-[#EFEAE2]">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-[11px]">Mempelai 1</Label>
                          <Input
                            value={identityFields.partner1FullName}
                            onChange={(e) =>
                              onUpdateIdentityFields({ partner1FullName: e.target.value })
                            }
                          />
                        </div>
                        <div>
                          <Label className="text-[11px]">Mempelai 2</Label>
                          <Input
                            value={identityFields.partner2FullName}
                            onChange={(e) =>
                              onUpdateIdentityFields({ partner2FullName: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <FileUploadField
                        module="INVITATION"
                        isPublic
                        value={identityFields.coverImageUrl}
                        onChange={(url) => onUpdateIdentityFields({ coverImageUrl: url })}
                        label="Foto Cover & Potret Lobby"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label className="text-[11px]">Alamat Pengiriman Hadiah (Gift Corner)</Label>
                    <Textarea
                      rows={2}
                      value={exp3d.giftShippingAddress}
                      onChange={(e) => update3d({ giftShippingAddress: e.target.value })}
                      placeholder="Alamat penerima kado pernikahan (opsional)"
                    />
                  </div>
                </div>

                {/* Rooms */}
                <div className="space-y-2 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-3">
                  <p className="font-semibold text-[#476251] uppercase tracking-wider text-[10px]">
                    3. Ruangan &amp; Titik Mulai
                  </p>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Titik Awal Eksplorasi</Label>
                    <select
                      value={exp3d.startRoom}
                      onChange={(e) => update3d({ startRoom: e.target.value as MansionRoomId })}
                      className="h-9 w-full rounded-xl border border-[#E8DFD3] bg-white px-2.5 text-xs"
                    >
                      {exp3d.enabledRooms.map((r) => (
                        <option key={r} value={r}>
                          {ROYAL_WEDDING_MANSION_ROOMS[r].name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {(exp3d.roomOrder.length > 0 ? exp3d.roomOrder : ALL_MANSION_ROOMS).map(
                      (roomId, idx) => {
                        const isCore = roomId === "grand-entrance" || roomId === "grand-lobby";
                        const enabled = exp3d.enabledRooms.includes(roomId);
                        return (
                          <div
                            key={roomId}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#EFEAE2] bg-white px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Switch
                                checked={enabled}
                                disabled={isCore}
                                onCheckedChange={(v) => toggleRoom(roomId, v)}
                              />
                              <span className="truncate font-medium">
                                {ROYAL_WEDDING_MANSION_ROOMS[roomId].name}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveRoomOrder(idx, -1)}
                                className="rounded p-1 hover:bg-[#FAF6EE] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === exp3d.roomOrder.length - 1}
                                onClick={() => moveRoomOrder(idx, 1)}
                                className="rounded p-1 hover:bg-[#FAF6EE] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Experience */}
                <div className="space-y-2.5 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-3">
                  <p className="font-semibold text-[#476251] uppercase tracking-wider text-[10px]">
                    4. Experience &amp; Kontrol Tamu
                  </p>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span>Kecepatan Jalan</span>
                      <span>{exp3d.walkSpeedMultiplier.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="1.6"
                      step="0.1"
                      value={exp3d.walkSpeedMultiplier}
                      onChange={(e) =>
                        update3d({ walkSpeedMultiplier: Number(e.target.value) })
                      }
                      className="w-full accent-[#9C752F]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span>Sensitivitas Kamera</span>
                      <span>{exp3d.lookSensitivity.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="1.8"
                      step="0.1"
                      value={exp3d.lookSensitivity}
                      onChange={(e) => update3d({ lookSensitivity: Number(e.target.value) })}
                      className="w-full accent-[#9C752F]"
                    />
                  </div>
                  <label className="flex items-center justify-between">
                    <span>Tampilkan Petunjuk Kontrol</span>
                    <Switch
                      checked={exp3d.showControlHints}
                      onCheckedChange={(v) => update3d({ showControlHints: v })}
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>Animasi Ambient &amp; Partikel Emas</span>
                    <Switch
                      checked={exp3d.enableAmbientAnimations}
                      onCheckedChange={(v) => update3d({ enableAmbientAnimations: v })}
                    />
                  </label>
                </div>
              </div>
            );
          })()}
        </div>

        {/* RIGHT PANEL: REAL-TIME LIVE PREVIEW CANVAS */}
        <div className="rounded-3xl border border-[#E8DFD3] bg-[#EAE5DD] p-3 sm:p-4 shadow-inner">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-white p-1 shadow-xs">
              {[
                { id: "mobile", label: "Mobile", icon: Smartphone },
                { id: "tablet", label: "Tablet", icon: Tablet },
                { id: "desktop", label: "Desktop", icon: Monitor },
              ].map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id as typeof viewport)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${viewport === vp.id
                        ? "bg-[#5C7C67] text-white"
                        : "text-[#647068] hover:text-[#1F2421]"
                      }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {vp.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {is3DTemplate && (
                <Button
                  variant="outline"
                  size="sm"
                  className={previewForce2d ? "bg-white" : "bg-[#FAF3E4] border-[#C5A059] text-[#8E6A2C]"}
                  onClick={() => setPreviewForce2d((v) => !v)}
                >
                  <Box className="h-3.5 w-3.5" />
                  {previewForce2d ? "Uji Mode 3D" : "Uji Fallback 2D"}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="bg-white"
                onClick={() => setMotionReplayKey((k) => k + 1)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Preview Animasi
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-white"
                onClick={() => setOpeningResetKey((k) => k + 1)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ulang Opening
              </Button>
            </div>
          </div>

          <div className="flex justify-center">
            <div
              className={`h-[640px] overflow-hidden rounded-3xl border-4 border-[#1F2421] bg-white shadow-2xl transition-all duration-300 ${viewport === "mobile"
                  ? "w-full max-w-[390px]"
                  : viewport === "tablet"
                    ? "w-full max-w-[768px]"
                    : "w-full rounded-2xl border"
                }`}
            >
              <InvitationRenderer
                template={template}
                data={renderData}
                studioConfig={studioConfig}
                mode="studio-preview"
                contained
                viewportHint={viewport}
                openingResetKey={openingResetKey}
                motionReplayKey={motionReplayKey}
                force2dFallback={previewForce2d}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Live Preview Before Publish Modal */}
      {fullPreviewOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/80 p-2 sm:p-4"
          onClick={() => setFullPreviewOpen(false)}
        >
          <div
            className="flex items-center justify-between rounded-t-2xl bg-[#1F2421] px-4 py-2.5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs font-semibold">
              Preview Penuh Sebelum Publikasi — {template.name}
            </span>
            <button
              type="button"
              onClick={() => setFullPreviewOpen(false)}
              className="rounded-lg p-1 hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            className="flex-1 overflow-hidden rounded-b-2xl bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <InvitationRenderer
              template={template}
              data={renderData}
              studioConfig={studioConfig}
              mode="studio-preview"
              contained
              viewportHint="desktop"
              openingResetKey={openingResetKey}
              motionReplayKey={motionReplayKey}
              force2dFallback={previewForce2d}
            />
          </div>
        </div>
      )}
    </div>
  );
}
