"use client";

import { Sparkles } from "lucide-react";
import type { TemplateDefinition } from "@/lib/invitations/types";
import { hexWithAlpha, resolveFontFamilyCss } from "@/lib/invitations/types";
import {
  resolveTemplateDemoMedia,
  type TemplateDemoMap,
} from "@/lib/invitations/template-demo-types";
import { OPENING_LABELS } from "@/lib/invitations/templates-registry";
import { CornerOrnament } from "./template-ornaments";
import { Kayon } from "./wayang/wayang-art";

interface TemplateThumbnailProps {
  template: TemplateDefinition;
  demoMap?: TemplateDemoMap | null;
  className?: string;
}

/**
 * Authentic miniature visual design preview for each template.
 * Uses Super Admin-configured demo photos (`resolveTemplateDemoMedia`),
 * avoiding any static `/public/demo/*` photo dependency.
 */
export function TemplateThumbnail({
  template,
  demoMap,
  className = "",
}: TemplateThumbnailProps) {
  const { palette, typography, heroVariant } = template;
  const headingFont = resolveFontFamilyCss(typography.headingFont, "heading");
  const resolvedMedia = resolveTemplateDemoMedia(template, demoMap);
  const photoUrl = resolvedMedia.thumbnailUrl;
  const brideUrl = resolvedMedia.partner2PhotoUrl;

  if (template.renderEngine === "elegan-grey") {
    return (
      <div
        className={`relative aspect-[4/3] w-full select-none overflow-hidden rounded-2xl border ${className}`}
        style={{
          backgroundColor: "#303333",
          borderColor: "#928573",
          color: "#FFFFFF",
        }}
      >
        <div className="mx-auto flex h-full w-[72%] flex-col justify-between overflow-hidden bg-[#E1D6C7] relative shadow-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt={template.name}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.22) 48%, rgba(26,28,28,0.82) 100%)",
            }}
          />
          <div className="relative z-10 pt-3 text-center">
            <p className="text-[7px] uppercase tracking-[0.22em] text-white/90">
              THE WEDDING OF
            </p>
            <p
              className="mt-0.5 text-xl leading-tight text-white"
              style={{ fontFamily: "var(--font-script), cursive" }}
            >
              Justin &amp; Sisca
            </p>
          </div>
          <div className="relative z-10 pb-2.5 px-2.5 flex flex-col items-center gap-1.5">
            <div className="flex gap-1">
              {["18", "08", "30", "00"].map((d, idx) => (
                <span
                  key={idx}
                  className="flex h-5 w-5 items-center justify-center rounded bg-[#928573] text-[8px] font-semibold text-white"
                >
                  {d}
                </span>
              ))}
            </div>
            <div className="h-3.5 w-[86%] rounded-full bg-[#928573]/95 flex items-center justify-around px-2">
              <span className="h-1.5 w-1.5 rounded-full bg-black/75" />
              <span className="h-1.5 w-1.5 rounded-full bg-black/75" />
              <span className="h-1.5 w-1.5 rounded-full bg-black/75" />
              <span className="h-2 w-2 rounded-xs bg-[#4970ea]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (template.renderEngine === "wayang-kelir") {
    return (
      <div
        className={`relative aspect-[4/3] w-full select-none overflow-hidden ${className}`}
        style={{ background: "radial-gradient(circle at 34% 40%, #FCE6B6, #F0CB8E 48%, #D2924C)", color: palette.text }}
      >
        <Kayon className="absolute -bottom-[7%] left-[7%] h-[101%] w-auto" />
        <p className="absolute right-[6%] top-[24%] text-right text-[1.7rem] leading-[0.95]" style={{ fontFamily: headingFont }}>
          Aditya
          <br />
          <span style={{ color: palette.primary }}>dan</span>
          <br />
          Sekar
        </p>
        <div
          className="absolute inset-x-0 bottom-0 h-[9%]"
          style={{ background: "linear-gradient(180deg, #8C8A4A, #474B20 60%, #2C3013)", borderTop: `2px solid ${palette.text}` }}
        />
      </div>
    );
  }

  if (template.renderEngine === "majalah-sah") {
    return (
      <div className={`relative aspect-[4/3] w-full select-none overflow-hidden ${className}`} style={{ background: palette.primary, color: "#FFFFFF" }}>
        <p
          className="absolute inset-x-0 top-[5%] text-center text-[11rem] font-bold leading-[0.76] tracking-[-0.045em]"
          style={{ fontFamily: resolveFontFamilyCss(typography.bodyFont, "body") }}
        >
          SAH
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brideUrl} alt="" loading="lazy" className="absolute bottom-0 right-[7%] h-[66%] w-[44%] object-cover object-[50%_18%]" />
        <p className="absolute bottom-[8%] left-[7%] text-[1.65rem] leading-[0.95]" style={{ fontFamily: headingFont }}>
          Rayhan
          <br />& Clarissa
        </p>
      </div>
    );
  }

  const hasInteractive = template.interactiveMode !== "none";

  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border select-none ${className}`}
      style={{
        backgroundColor: palette.background,
        color: palette.text,
        borderColor: palette.border,
      }}
    >
      {/* Subtle Ambient Surface Tint */}
      <div
        className="absolute inset-0"
        style={{
          background: template.isDark
            ? `radial-gradient(circle at 50% 20%, ${hexWithAlpha(palette.primary, 0.2)}, transparent 70%)`
            : `radial-gradient(circle at 50% 20%, ${hexWithAlpha(palette.secondary, 0.18)}, transparent 72%)`,
        }}
      />

      {/* Category Corner Ornament */}
      <CornerOrnament
        pack={template.ornamentPack}
        color={palette.primary}
        secondaryColor={palette.secondary}
        level="balanced"
        position="top-left"
        className="absolute top-1 left-1 !w-12 !h-12 opacity-80"
      />
      <CornerOrnament
        pack={template.ornamentPack}
        color={palette.primary}
        secondaryColor={palette.secondary}
        level="balanced"
        position="bottom-right"
        className="absolute bottom-1 right-1 !w-12 !h-12 opacity-80"
      />

      {/* Miniature Layout Variants */}
      {heroVariant === "split-editorial" ? (
        <div className="relative z-10 grid h-full grid-cols-[1.1fr_1fr] items-center gap-2.5 p-4">
          <div className="text-left">
            <p
              className="text-[8px] font-semibold uppercase tracking-[0.2em]"
              style={{ color: palette.primary }}
            >
              {template.categoryLabel}
            </p>
            <p
              className="mt-1 text-lg font-semibold leading-tight"
              style={{ fontFamily: headingFont }}
            >
              Rayhan &amp; Clarissa
            </p>
            <span
              className="mt-2 inline-block rounded-full px-2.5 py-0.5 text-[8px] font-semibold"
              style={{ backgroundColor: palette.buttonBg, color: palette.buttonText }}
            >
              Buka Undangan
            </span>
          </div>
          <div
            className="ea-shadow-photo h-full max-h-[130px] overflow-hidden rounded-xl border"
            style={{ borderColor: hexWithAlpha(palette.primary, 0.35) }}
          >
            <img src={photoUrl} alt={template.name} className="h-full w-full object-cover" />
          </div>
        </div>
      ) : heroVariant === "fullbleed-cinema" || heroVariant === "cinematic-landscape" ? (
        <div className="relative z-10 flex h-full flex-col justify-between p-3.5">
          <img
            src={photoUrl}
            alt={template.name}
            className="absolute inset-0 h-full w-full object-cover opacity-75"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, ${hexWithAlpha(palette.background, 0.25)}, ${hexWithAlpha(palette.background, 0.88)})`,
            }}
          />
          <div className="relative z-10 flex items-center justify-between text-[7px] uppercase tracking-[0.22em] opacity-90">
            <span>{template.destinationMeta?.elevationOrFeature || "2.39:1 CINEMA"}</span>
          </div>
          <div className="relative z-10 text-center pb-1">
            <p className="text-xl font-semibold" style={{ fontFamily: headingFont }}>
              Rayhan &amp; Clarissa
            </p>
            <p className="text-[8px] opacity-85">{template.destinationMeta?.region || "The Wedding Celebration"}</p>
          </div>
        </div>
      ) : heroVariant === "polaroid-collage" ? (
        <div className="relative z-10 flex h-full items-center justify-center gap-3 p-4">
          <div
            className="-rotate-6 rounded-md p-1.5 shadow-md w-20"
            style={{ backgroundColor: palette.surface, border: `1px solid ${palette.border}` }}
          >
            <img src={brideUrl} alt="" className="h-20 w-full object-cover rounded-sm" />
          </div>
          <div className="text-center max-w-[130px]">
            <p className="text-[8px] uppercase tracking-widest" style={{ color: palette.primary }}>
              {OPENING_LABELS[template.openingType].label}
            </p>
            <p className="mt-0.5 text-base font-semibold leading-tight" style={{ fontFamily: headingFont }}>
              Rayhan &amp; Clarissa
            </p>
            <span
              className="mt-1.5 inline-block rounded-full px-2 py-0.5 text-[8px] font-semibold"
              style={{ backgroundColor: palette.buttonBg, color: palette.buttonText }}
            >
              Save The Date
            </span>
          </div>
        </div>
      ) : heroVariant === "palace-gate" ? (
        <div className="relative z-10 flex h-full items-center justify-center p-3.5">
          <div
            className="flex h-full w-full items-center justify-between rounded-2xl border px-3"
            style={{ borderColor: hexWithAlpha(palette.primary, 0.55), backgroundColor: hexWithAlpha(palette.surface, 0.55) }}
          >
            <div className="h-24 w-8 rounded-l-full border-r" style={{ borderColor: hexWithAlpha(palette.primary, 0.45), backgroundColor: hexWithAlpha(palette.primary, 0.08) }} />
            <div className="text-center px-1">
              <p className="text-[7px] uppercase tracking-[0.25em]" style={{ color: palette.primary }}>Royal Gate</p>
              <p className="mt-1 text-base font-semibold" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
              <span className="mt-1.5 inline-block rounded-full px-2 py-0.5 text-[8px] font-semibold" style={{ backgroundColor: palette.buttonBg, color: palette.buttonText }}>
                Buka Gerbang
              </span>
            </div>
            <div className="h-24 w-8 rounded-r-full border-l" style={{ borderColor: hexWithAlpha(palette.primary, 0.45), backgroundColor: hexWithAlpha(palette.primary, 0.08) }} />
          </div>
        </div>
      ) : heroVariant === "museum-frame" ? (
        <div className="relative z-10 flex h-full items-center justify-center p-4">
          <div
            className="flex w-full items-center gap-3 rounded-xl border-2 p-2.5 shadow-sm"
            style={{ borderColor: palette.primary, backgroundColor: palette.surface }}
          >
            <div className="h-20 w-16 shrink-0 overflow-hidden border p-1" style={{ borderColor: hexWithAlpha(palette.primary, 0.45) }}>
              <img src={photoUrl} alt={template.name} className="h-full w-full object-cover" />
            </div>
            <div className="text-left">
              <p className="text-[7px] uppercase tracking-[0.2em]" style={{ color: palette.primary }}>Gallery Edition</p>
              <p className="mt-0.5 text-sm font-semibold leading-tight" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
              <p className="mt-1 text-[8px] opacity-75">Exhibition of Love</p>
            </div>
          </div>
        </div>
      ) : heroVariant === "postcard-stamp" ? (
        <div className="relative z-10 flex h-full items-center justify-center p-4">
          <div
            className="flex h-full w-full items-center justify-between rounded-lg border-2 border-dashed p-3"
            style={{ borderColor: hexWithAlpha(palette.primary, 0.6), backgroundColor: hexWithAlpha(palette.surface, 0.85) }}
          >
            <div className="text-left max-w-[130px]">
              <p className="text-[7px] uppercase tracking-[0.2em]" style={{ color: palette.primary }}>Postcard Edition</p>
              <p className="mt-1 text-base font-semibold leading-tight" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
            </div>
            <div className="flex h-12 w-10 items-center justify-center border border-dotted text-[7px] font-bold" style={{ borderColor: palette.primary, color: palette.primary }}>
              STAMP
            </div>
          </div>
        </div>
      ) : heroVariant === "floating-island" ? (
        <div className="relative z-10 flex h-full flex-col items-center justify-center p-4 text-center">
          <div
            className="rounded-2xl border px-4 py-3 shadow-md backdrop-blur-sm"
            style={{ borderColor: hexWithAlpha(palette.primary, 0.4), backgroundColor: hexWithAlpha(palette.surface, 0.88) }}
          >
            <p className="text-[7px] uppercase tracking-[0.24em]" style={{ color: palette.primary }}>Floating Edition</p>
            <p className="mt-1 text-base font-semibold" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
            <span className="mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[8px] font-semibold" style={{ backgroundColor: palette.buttonBg, color: palette.buttonText }}>
              Explore Story
            </span>
          </div>
        </div>
      ) : heroVariant === "floating-photo-editorial" ? (
        <div className="relative z-10 flex h-full flex-col justify-between p-3">
          <div className="ea-shadow-photo h-24 w-full overflow-hidden rounded-xl">
            <img src={photoUrl} alt={template.name} className="h-full w-full object-cover" />
          </div>
          <div
            className="ea-shadow-float mx-2 -mt-6 rounded-xl border px-3 py-2 text-center backdrop-blur-sm"
            style={{ borderColor: hexWithAlpha(palette.primary, 0.25), backgroundColor: hexWithAlpha(palette.surface, 0.95) }}
          >
            <p className="text-sm font-semibold leading-tight" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
            <p className="mt-0.5 text-[7px] uppercase tracking-[0.2em]" style={{ color: palette.primary }}>Floating Editorial</p>
          </div>
        </div>
      ) : heroVariant === "magazine-cover" ? (
        <div className="relative z-10 flex h-full flex-col justify-end p-3.5">
          <img src={photoUrl} alt={template.name} className="absolute inset-0 h-full w-full object-cover opacity-80" />
          <div
            className="absolute inset-0"
            style={{ background: `linear-gradient(180deg, ${hexWithAlpha("#111714", 0.2)}, ${hexWithAlpha(palette.background, 0.92)})` }}
          />
          <div className="relative z-10 border-t pt-1.5 text-left" style={{ borderColor: hexWithAlpha(palette.primary, 0.45) }}>
            <p className="text-[7px] uppercase tracking-[0.26em]" style={{ color: palette.primary }}>EVERAFTER ISSUE</p>
            <p className="text-base font-semibold leading-tight" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
          </div>
        </div>
      ) : heroVariant === "travel-journal" ? (
        <div className="relative z-10 flex h-full items-center gap-2.5 p-3.5">
          <div className="ea-shadow-photo h-28 w-24 shrink-0 overflow-hidden rounded-lg p-1" style={{ backgroundColor: palette.surface }}>
            <img src={photoUrl} alt={template.name} className="h-full w-full object-cover rounded-sm" />
          </div>
          <div className="text-left">
            <p className="text-[7px] uppercase tracking-[0.22em]" style={{ color: palette.primary }}>Travel Journal</p>
            <p className="mt-1 text-base font-semibold leading-tight" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
            <p className="mt-1 text-[8px] opacity-75 line-clamp-2">{template.tagline}</p>
          </div>
        </div>
      ) : heroVariant === "layered-collage" ? (
        <div className="relative z-10 flex h-full items-center justify-center p-3">
          <div className="ea-shadow-photo relative h-24 w-36 overflow-hidden rounded-xl">
            <img src={photoUrl} alt={template.name} className="h-full w-full object-cover" />
          </div>
          <div
            className="ea-shadow-float -ml-10 mt-6 rounded-xl border px-3 py-2 text-left"
            style={{ backgroundColor: palette.surface, borderColor: hexWithAlpha(palette.primary, 0.25) }}
          >
            <p className="text-[7px] uppercase tracking-[0.18em]" style={{ color: palette.primary }}>Layered Depth</p>
            <p className="text-xs font-semibold" style={{ fontFamily: headingFont }}>R &amp; C</p>
          </div>
        </div>
      ) : heroVariant === "vertical-editorial" ? (
        <div className="relative z-10 grid h-full grid-cols-[1fr_1.1fr] items-stretch gap-2 p-3">
          <div className="flex flex-col justify-between py-1 text-left">
            <p className="text-[7px] uppercase tracking-[0.22em]" style={{ color: palette.primary }}>Editorial</p>
            <div>
              <p className="text-sm font-semibold leading-tight" style={{ fontFamily: headingFont }}>Rayhan &amp; Clarissa</p>
              <p className="mt-1 text-[7px] opacity-75">{template.destinationMeta?.coordinates || "Indonesia"}</p>
            </div>
          </div>
          <div className="ea-shadow-photo h-full overflow-hidden rounded-t-full rounded-b-lg">
            <img src={photoUrl} alt={template.name} className="h-full w-full object-cover" />
          </div>
        </div>
      ) : (
        /* Centered Arch / Monogram Crest / Glass Floating / Heritage */
        <div className="relative z-10 flex h-full flex-col items-center justify-center p-4 text-center">
          <div
            className="relative mb-2 h-16 w-14 overflow-hidden rounded-t-full border-2 shadow-sm"
            style={{ borderColor: hexWithAlpha(palette.primary, 0.65) }}
          >
            <img src={photoUrl} alt={template.name} className="h-full w-full object-cover" />
          </div>
          <p
            className="text-[8px] font-semibold uppercase tracking-[0.22em]"
            style={{ color: palette.primary }}
          >
            The Wedding Of
          </p>
          <p className="mt-0.5 text-lg font-semibold leading-none" style={{ fontFamily: headingFont }}>
            R &amp; C
          </p>
          <div
            className="mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[8px] font-semibold"
            style={{ backgroundColor: palette.buttonBg, color: palette.buttonText }}
          >
            {OPENING_LABELS[template.openingType].label}
          </div>
        </div>
      )}

      {/* Badges Overlay */}
      <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1">
        {template.experienceMode === "3d-world" ? (
          <span
            className="rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-sm"
            style={{ backgroundColor: "#9C752F" }}
          >
            3D FIRST-PERSON
          </span>
        ) : template.collection === "adventure" ? (
          <span
            className="rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-sm"
            style={{ backgroundColor: "#3D5A47" }}
          >
            Nature
          </span>
        ) : (
          template.isNew && (
            <span
              className="rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-sm"
              style={{ backgroundColor: palette.primary }}
            >
              BARU
            </span>
          )
        )}
        {hasInteractive && (
          <span
            className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[9px] font-semibold backdrop-blur-sm"
            style={{
              backgroundColor: hexWithAlpha(palette.surface, 0.88),
              color: palette.primary,
              border: `1px solid ${hexWithAlpha(palette.primary, 0.35)}`,
            }}
          >
            <Sparkles className="h-2.5 w-2.5" />
            Interaktif
          </span>
        )}
      </div>
    </div>
  );
}
