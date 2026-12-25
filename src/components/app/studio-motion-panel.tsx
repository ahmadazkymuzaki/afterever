"use client";

import { ImageIcon, RotateCcw } from "lucide-react";
import { FileUploadField } from "@/components/ui/file-upload";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  BACKDROP_URL_PATTERN,
  type BackdropFocusId,
  type BackdropSlotKey,
  type MotionIntensityId,
  type StudioBackdropPhoto,
  type StudioCustomization,
} from "@/lib/invitations/types";

const SLOTS: Array<{ key: BackdropSlotKey; label: string; hint: string }> = [
  { key: "hero", label: "Latar Hero", hint: "Di balik nama mempelai (bila tema tidak memakai foto penuh)." },
  { key: "middle", label: "Latar Tengah", hint: "Di balik hitung mundur, atau acara bila hitung mundur mati." },
  { key: "closing", label: "Latar Penutup", hint: "Di balik ucapan terima kasih." },
];

const INTENSITIES: Array<{ id: MotionIntensityId; label: string }> = [
  { id: "soft", label: "Lembut" },
  { id: "balanced", label: "Seimbang" },
  { id: "dramatic", label: "Dramatis" },
];

const FOCUSES: Array<{ id: BackdropFocusId; label: string }> = [
  { id: "top", label: "Atas" },
  { id: "center", label: "Tengah" },
  { id: "bottom", label: "Bawah" },
];

const pill = (active: boolean) =>
  `h-8 rounded-xl text-xs font-semibold cursor-pointer ${
    active ? "bg-[#1F2421] text-white" : "border border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421]"
  }`;

/**
 * Studio controls for the shared motion system: smooth scroll, cursor glow, intensity and
 * the three section-backdrop photos (picked from the invitation's own public photos or uploaded).
 */
export function StudioMotionPanel({
  studioConfig,
  candidatePhotos,
  onChange,
}: {
  studioConfig: StudioCustomization;
  /** Cover + gallery photos already in this invitation. */
  candidatePhotos: string[];
  onChange: (next: StudioCustomization) => void;
}) {
  const backdrops = studioConfig.backdrops ?? {};
  // Only public media of this workspace (or bundled demo photos) can be shown to guests as a backdrop.
  const pickable = [...new Set(candidatePhotos.filter((u) => BACKDROP_URL_PATTERN.test(u)))].slice(0, 12);

  const setSlot = (slot: BackdropSlotKey, photo: StudioBackdropPhoto | null) => {
    const next = { ...backdrops };
    if (photo) next[slot] = photo;
    else delete next[slot];
    onChange({ ...studioConfig, backdrops: next });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl bg-[#FAF8F5] p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[#1F2421]">Scroll Halus</p>
            <p className="text-[11px] text-[#647068]">Gulir mouse terasa lembut di desktop. HP tetap scroll biasa.</p>
          </div>
          <Switch
            checked={studioConfig.smoothScroll !== false}
            onCheckedChange={(v) => onChange({ ...studioConfig, smoothScroll: v })}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[#1F2421]">Cahaya Kursor</p>
            <p className="text-[11px] text-[#647068]">Cahaya lembut warna aksen mengikuti mouse (desktop saja).</p>
          </div>
          <Switch
            checked={studioConfig.cursorGlow !== false}
            onCheckedChange={(v) => onChange({ ...studioConfig, cursorGlow: v })}
          />
        </div>
        <div className="space-y-1 pt-1">
          <Label className="text-xs">Intensitas Gerak</Label>
          <div className="grid grid-cols-3 gap-2">
            {INTENSITIES.map((it) => (
              <button
                key={it.id}
                type="button"
                aria-pressed={(studioConfig.motionIntensity ?? "balanced") === it.id}
                onClick={() => onChange({ ...studioConfig, motionIntensity: it.id })}
                className={pill((studioConfig.motionIntensity ?? "balanced") === it.id)}
              >
                {it.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <p className="font-semibold text-[#1F2421]">Foto Latar Section</p>
          <p className="text-[11px] text-[#647068]">
            Kosongkan untuk otomatis: foto sampul, lalu galeri, lalu foto bawaan tema. Kontras teks dijaga otomatis.
          </p>
        </div>
        {SLOTS.map((slot) => {
          const current = backdrops[slot.key];
          return (
            <div key={slot.key} className="space-y-2 rounded-xl border border-[#E8DFD3] p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#1F2421]">{slot.label}</p>
                  <p className="text-[11px] text-[#647068]">{slot.hint}</p>
                </div>
                {current && (
                  <button
                    type="button"
                    onClick={() => setSlot(slot.key, null)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#5C7C67] hover:bg-[#EBF1EC] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" /> Otomatis
                  </button>
                )}
              </div>

              {pickable.length > 0 && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Pilih ${slot.label}`}>
                  {pickable.map((url) => (
                    <button
                      key={url}
                      type="button"
                      aria-pressed={current?.url === url}
                      onClick={() => setSlot(slot.key, { url, dim: current?.dim, focus: current?.focus })}
                      className={`h-12 w-12 overflow-hidden rounded-lg border-2 cursor-pointer ${
                        current?.url === url ? "border-[#5C7C67]" : "border-transparent opacity-80 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2">
                {!current && pickable.length === 0 && <ImageIcon className="h-4 w-4 text-[#A09A90]" />}
                <FileUploadField
                  module="INVITATION"
                  isPublic
                  value={current && !pickable.includes(current.url) ? current.url : null}
                  onChange={(url) => setSlot(slot.key, url ? { url, dim: current?.dim, focus: current?.focus } : null)}
                  label="Unggah Foto Baru"
                />
              </div>

              {current && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>Redup</span>
                      <span>{Math.round((current.dim ?? studioConfig.overlayOpacity) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      aria-label={`Tingkat redup ${slot.label}`}
                      value={current.dim ?? studioConfig.overlayOpacity}
                      onChange={(e) => setSlot(slot.key, { ...current, dim: Number(e.target.value) })}
                      className="w-full accent-[#5C7C67]"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px]">Fokus Foto</span>
                    <div className="grid grid-cols-3 gap-1">
                      {FOCUSES.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={(current.focus ?? "center") === f.id}
                          onClick={() => setSlot(slot.key, { ...current, focus: f.id })}
                          className={pill((current.focus ?? "center") === f.id)}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
