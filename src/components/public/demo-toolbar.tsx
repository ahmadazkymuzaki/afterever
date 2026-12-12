"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Crown,
  Monitor,
  Palette,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from "lucide-react";
import { InvitationRenderer } from "@/components/invitations/invitation-renderer";
import {
  EVERAFTER_MUSIC_LIBRARY,
  OPENING_LABELS,
  STUDIO_COLOR_PRESETS,
  STUDIO_FONT_PAIRINGS,
} from "@/lib/invitations/templates-registry";
import type {
  InvitationRenderData,
  OpeningAnimationType,
  PersonalizedGuestInfo,
  StudioCustomization,
  TemplateDefinition,
} from "@/lib/invitations/types";

interface DemoPageClientProps {
  template: TemplateDefinition;
  baseData: InvitationRenderData;
  baseStudioConfig: StudioCustomization;
  personalizedGuest: PersonalizedGuestInfo;
}

export function DemoPageClient({
  template,
  baseData,
  baseStudioConfig,
  personalizedGuest,
}: DemoPageClientProps) {
  const [viewport, setViewport] = useState<"mobile" | "tablet" | "desktop">("desktop");
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [openingResetKey, setOpeningResetKey] = useState(0);

  // Ephemeral browser-only customization (strictly read-only, zero DB calls)
  const [demoPrimary, setDemoPrimary] = useState(baseData.settings.primaryColor);
  const [demoBg, setDemoBg] = useState(baseData.settings.backgroundColor);
  const [demoText, setDemoText] = useState(baseStudioConfig.textColor || template.palette.text);
  const [demoFontHeading, setDemoFontHeading] = useState(template.typography.headingFont);
  const [demoFontBody, setDemoFontBody] = useState(template.typography.bodyFont);
  const [demoOpening, setDemoOpening] = useState<OpeningAnimationType>(
    baseStudioConfig.openingStyle || template.openingType
  );
  const [demoMusicUrl, setDemoMusicUrl] = useState(baseData.musicUrl);

  const effectiveData = useMemo<InvitationRenderData>(() => {
    const chosenTrack = EVERAFTER_MUSIC_LIBRARY.find((t) => t.url === demoMusicUrl);
    return {
      ...baseData,
      musicUrl: demoMusicUrl,
      musicTitle: chosenTrack?.title || baseData.musicTitle,
      settings: {
        ...baseData.settings,
        primaryColor: demoPrimary,
        backgroundColor: demoBg,
        fontHeading: demoFontHeading,
        fontBody: demoFontBody,
      },
    };
  }, [baseData, demoPrimary, demoBg, demoFontHeading, demoFontBody, demoMusicUrl]);

  const effectiveStudio = useMemo<StudioCustomization>(
    () => ({
      ...baseStudioConfig,
      textColor: demoText,
      buttonColor: demoPrimary,
      openingStyle: demoOpening,
    }),
    [baseStudioConfig, demoText, demoPrimary, demoOpening]
  );

  function resetDemoOverrides() {
    setDemoPrimary(baseData.settings.primaryColor);
    setDemoBg(baseData.settings.backgroundColor);
    setDemoText(baseStudioConfig.textColor || template.palette.text);
    setDemoFontHeading(template.typography.headingFont);
    setDemoFontBody(template.typography.bodyFont);
    setDemoOpening(baseStudioConfig.openingStyle || template.openingType);
    setDemoMusicUrl(baseData.musicUrl);
    setOpeningResetKey((k) => k + 1);
  }

  return (
    <div className="min-h-screen bg-[#151817]">
      {/* Persistent Top Demo Toolbar */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#1B1F1D]/95 px-3 py-2.5 text-white backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/templates"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium hover:bg-white/15"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Katalog 50 Template</span>
              <span className="sm:hidden">Katalog</span>
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs sm:text-sm font-semibold">{template.name}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    template.isPremium
                      ? "bg-[#D4AF37]/20 text-[#F2D57E]"
                      : "bg-emerald-500/20 text-emerald-200"
                  }`}
                >
                  {template.isPremium && <Crown className="h-2.5 w-2.5" />}
                  {template.isPremium ? "Premium" : "Gratis"}
                </span>
              </div>
              <p className="hidden md:block text-[11px] text-white/60">
                {template.categoryLabel} &bull; Live Demo Read-Only
              </p>
            </div>
          </div>

          {/* Desktop Viewport Switcher */}
          <div className="hidden lg:flex items-center gap-1 rounded-xl bg-white/10 p-1">
            {[
              { id: "mobile", label: "Mobile 390px", icon: Smartphone },
              { id: "tablet", label: "Tablet 768px", icon: Tablet },
              { id: "desktop", label: "Desktop Full", icon: Monitor },
            ].map((vp) => {
              const Icon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewport(vp.id as typeof viewport)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium cursor-pointer ${
                    viewport === vp.id ? "bg-white text-[#1F2421]" : "text-white/75 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {vp.label}
                </button>
              );
            })}
          </div>

          {/* Demo Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setOpeningResetKey((k) => k + 1)}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium hover:bg-white/15 cursor-pointer"
              title="Putar ulang animasi pembuka"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Ulang Opening</span>
            </button>

            <button
              type="button"
              onClick={() => setCustomizerOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium hover:bg-white/20 cursor-pointer"
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Uji Kustomisasi</span>
            </button>

            <Link
              href={`/register?template=${encodeURIComponent(template.code)}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5C7C67] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#476251]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Gunakan Template
            </Link>
          </div>
        </div>
      </header>

      {/* Ephemeral Demo Customizer Drawer (No DB write) */}
      {customizerOpen && (
        <div className="border-b border-white/10 bg-[#232826] px-4 py-4 text-white">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div>
                <p className="text-xs font-semibold text-[#B9D6C2]">
                  Sandbox Kustomisasi Demo (Sementara di Browser)
                </p>
                <p className="text-[11px] text-white/65">
                  Coba ganti palet warna, tipografi, opening animation, dan musik tanpa mengubah database.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetDemoOverrides}
                  className="rounded-lg border border-white/20 px-2.5 py-1 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  Reset Bawaan
                </button>
                <button
                  type="button"
                  onClick={() => setCustomizerOpen(false)}
                  aria-label="Tutup panel demo"
                  className="rounded-lg p-1 text-white/70 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div>
                <label className="block mb-1 text-white/75">Preset Warna Cepat</label>
                <select
                  onChange={(e) => {
                    const preset = STUDIO_COLOR_PRESETS.find((p) => p.id === e.target.value);
                    if (preset) {
                      setDemoPrimary(preset.primaryColor);
                      setDemoBg(preset.backgroundColor);
                      setDemoText(preset.textColor);
                    }
                  }}
                  defaultValue=""
                  className="h-9 w-full rounded-xl border border-white/15 bg-[#151817] px-2.5 text-white"
                >
                  <option value="" disabled>
                    Pilih preset palet...
                  </option>
                  {STUDIO_COLOR_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1 text-white/75">Pasangan Font</label>
                <select
                  onChange={(e) => {
                    const pair = STUDIO_FONT_PAIRINGS.find((p) => p.id === e.target.value);
                    if (pair) {
                      setDemoFontHeading(pair.headingFont);
                      setDemoFontBody(pair.bodyFont);
                    }
                  }}
                  defaultValue=""
                  className="h-9 w-full rounded-xl border border-white/15 bg-[#151817] px-2.5 text-white"
                >
                  <option value="" disabled>
                    Pilih font...
                  </option>
                  {STUDIO_FONT_PAIRINGS.map((fp) => (
                    <option key={fp.id} value={fp.id}>
                      {fp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1 text-white/75">Animasi Opening</label>
                <select
                  value={demoOpening}
                  onChange={(e) => {
                    setDemoOpening(e.target.value as OpeningAnimationType);
                    setOpeningResetKey((k) => k + 1);
                  }}
                  className="h-9 w-full rounded-xl border border-white/15 bg-[#151817] px-2.5 text-white"
                >
                  {(Object.keys(OPENING_LABELS) as OpeningAnimationType[]).map((key) => (
                    <option key={key} value={key}>
                      {OPENING_LABELS[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1 text-white/75">Musik Latar Library</label>
                <select
                  value={demoMusicUrl || ""}
                  onChange={(e) => setDemoMusicUrl(e.target.value)}
                  className="h-9 w-full rounded-xl border border-white/15 bg-[#151817] px-2.5 text-white"
                >
                  {EVERAFTER_MUSIC_LIBRARY.map((tr) => (
                    <option key={tr.id} value={tr.url}>
                      {tr.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Viewport Frame */}
      <div
        className={
          viewport === "desktop"
            ? "w-full"
            : "mx-auto my-6 flex justify-center px-3"
        }
      >
        <div
          className={
            viewport === "desktop"
              ? "w-full"
              : viewport === "tablet"
                ? "h-[82vh] w-full max-w-[768px] overflow-hidden rounded-3xl border-4 border-white/20 shadow-2xl"
                : "h-[82vh] w-full max-w-[390px] overflow-hidden rounded-[2.2rem] border-[6px] border-white/25 shadow-2xl"
          }
        >
          <InvitationRenderer
            template={template}
            data={effectiveData}
            studioConfig={effectiveStudio}
            personalizedGuest={personalizedGuest}
            mode="demo"
            contained={viewport !== "desktop"}
            viewportHint={viewport}
            openingResetKey={openingResetKey}
          />
        </div>
      </div>
    </div>
  );
}
