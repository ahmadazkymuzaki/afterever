"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Crown, ExternalLink, Heart, Lock, Search, Sparkles, X } from "lucide-react";
import { TemplateThumbnail } from "@/components/invitations/template-thumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  INVITATION_TEMPLATES,
  OPENING_LABELS,
  TEMPLATE_CATEGORIES,
  resolveTemplateDefinition,
} from "@/lib/invitations/templates-registry";
import type { TemplateDemoMap } from "@/lib/invitations/template-demo-types";
import type { TemplateCategoryId, TemplateDefinition } from "@/lib/invitations/types";

export interface DbTemplateItem {
  id: string;
  code: string;
  name: string;
  description: string;
  previewColor: string;
  accentColor: string;
  fontHeading: string;
  fontBody: string;
  isPremium: boolean;
}

interface TemplateSelectorProps {
  dbTemplates: DbTemplateItem[];
  currentTemplateId: string;
  canUsePremium: boolean;
  highlightedCode?: string | null;
  saving?: boolean;
  demoMap?: TemplateDemoMap | null;
  onConfirmSelect: (dbTemplate: DbTemplateItem, applyTemplatePalette: boolean) => Promise<void> | void;
}

export function TemplateSelector({
  dbTemplates,
  currentTemplateId,
  canUsePremium,
  highlightedCode,
  saving = false,
  demoMap,
  onConfirmSelect,
}: TemplateSelectorProps) {
  const [search, setSearch] = useState("");
  const [collection, setCollection] = useState<
    "ALL" | "IMMERSIVE_3D" | "ADVENTURE" | "NEW" | "CORE" | "FAVORITES"
  >("ALL");
  const [category, setCategory] = useState<TemplateCategoryId | "ALL">("ALL");
  const [tier, setTier] = useState<"ALL" | "FREE" | "PREMIUM">("ALL");
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("everafter_favorite_templates");
      if (saved) setFavorites(JSON.parse(saved));
    } catch {
      // Ignore storage error
    }
  }, []);

  function toggleFavorite(code: string) {
    setFavorites((prev) => {
      const next = prev.includes(code)
        ? prev.filter((c) => c !== code)
        : [...prev, code];
      try {
        window.localStorage.setItem("everafter_favorite_templates", JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }

  const [pendingSelect, setPendingSelect] = useState<{
    def: TemplateDefinition;
    db: DbTemplateItem;
  } | null>(null);
  const [applyPalette, setApplyPalette] = useState(true);

  const dbByCode = useMemo(() => {
    const map = new Map<string, DbTemplateItem>();
    for (const item of dbTemplates) {
      map.set(item.code, item);
    }
    return map;
  }, [dbTemplates]);

  const highlightedResolved = useMemo(
    () => resolveTemplateDefinition(highlightedCode),
    [highlightedCode]
  );

  const filteredDefs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return INVITATION_TEMPLATES.filter((t) => {
      if (collection === "IMMERSIVE_3D" && t.experienceMode !== "3d-world") return false;
      if (collection === "ADVENTURE" && t.collection !== "adventure") return false;
      if (collection === "NEW" && !t.isNew) return false;
      if (collection === "CORE" && t.isNew) return false;
      if (collection === "FAVORITES" && !favorites.includes(t.code)) return false;
      if (category !== "ALL" && t.categoryId !== category) return false;
      if (tier === "FREE" && t.isPremium) return false;
      if (tier === "PREMIUM" && !t.isPremium) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q) ||
        t.tags.some((tg) => tg.toLowerCase().includes(q))
      );
    });
  }, [search, collection, category, tier, favorites]);

  return (
    <div className="space-y-5">
      {/* Highlight Banner when redirected with ?selectTemplate= */}
      {highlightedResolved && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#5C7C67]/40 bg-[#EBF1EC]/70 p-4">
          <div>
            <p className="text-xs font-semibold text-[#476251]">
              Template Pilihan Anda: {highlightedResolved.name} ({highlightedResolved.categoryLabel})
            </p>
            <p className="text-xs text-[#647068]">
              {highlightedResolved.isPremium && !canUsePremium
                ? "Template ini membutuhkan paket Premium. Upgrade paket untuk menerapkannya langsung tanpa kehilangan data."
                : "Klik 'Terapkan Template' untuk mengaktifkan desain ini di undangan Anda."}
            </p>
          </div>
          {highlightedResolved.isPremium && !canUsePremium ? (
            <a href="/app/billing/plans">
              <Button size="sm">
                <Crown className="h-3.5 w-3.5" />
                Upgrade ke Premium
              </Button>
            </a>
          ) : (
            (() => {
              const db = dbByCode.get(highlightedResolved.code);
              if (!db) return null;
              return (
                <Button
                  size="sm"
                  onClick={() => {
                    setPendingSelect({ def: highlightedResolved, db });
                    setApplyPalette(true);
                  }}
                >
                  Terapkan {highlightedResolved.name}
                </Button>
              );
            })()
          )}
        </div>
      )}

      {/* Search & Filter */}
      <div className="rounded-2xl border border-[#E8DFD3] bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "ALL", label: "Semua 121" },
              { id: "IMMERSIVE_3D", label: "3D World Mansion (1)" },
              { id: "ADVENTURE", label: "Adventure & Nature (20)" },
              { id: "NEW", label: "Koleksi Baru (71)" },
              { id: "CORE", label: "50 Koleksi Awal" },
              { id: "FAVORITES", label: `Favorit (${favorites.length})` },
            ] as const
          ).map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => setCollection(col.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                collection === col.id
                  ? "bg-[#1F2421] text-white"
                  : "bg-[#F3EFEA] text-[#4E5952]"
              }`}
            >
              {col.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-[1.5fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari dari 121 template (nama, 3D mansion, alam, interaktif)..."
              className="h-10 w-full rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] pl-9 pr-3 text-sm outline-none focus:border-[#5C7C67]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "ALL", label: "Semua (121)" },
                { id: "FREE", label: "Gratis (24)" },
                { id: "PREMIUM", label: "Premium (97)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTier(opt.id)}
                className={`h-10 rounded-xl px-3 text-xs font-semibold cursor-pointer ${
                  tier === opt.id
                    ? "bg-[#5C7C67] text-white"
                    : "border border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
              category === "ALL"
                ? "bg-[#1F2421] text-white"
                : "bg-[#F3EFEA] text-[#4E5952] hover:bg-[#E8DFD3]"
            }`}
          >
            Semua Kategori
          </button>
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                category === cat.id
                  ? "bg-[#5C7C67] text-white"
                  : "bg-[#F3EFEA] text-[#4E5952] hover:bg-[#E8DFD3]"
              }`}
            >
              {cat.code}. {cat.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* 50 Template Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredDefs.map((tpl) => {
          const db = dbByCode.get(tpl.code);
          const isCurrent = db?.id === currentTemplateId;
          const isLocked = tpl.isPremium && !canUsePremium;

          return (
            <div
              key={tpl.code}
              className={`flex flex-col justify-between rounded-2xl border p-3.5 transition-all ${
                isCurrent
                  ? "border-[#5C7C67] ring-2 ring-[#5C7C67]/30 bg-[#EBF1EC]/25"
                  : "border-[#E8DFD3] bg-white hover:border-[#5C7C67]/60"
              }`}
            >
              <div>
                <TemplateThumbnail template={tpl} demoMap={demoMap} />

                <div className="mt-3 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#647068]">
                      {tpl.categoryLabel}
                    </p>
                    <h3 className="text-base font-semibold text-[#1F2421] flex items-center gap-1.5">
                      {tpl.name}
                      {isCurrent && <CheckCircle2 className="h-4 w-4 text-[#5C7C67]" />}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(tpl.code)}
                      aria-label={favorites.includes(tpl.code) ? "Hapus favorit" : "Favorit"}
                      className="rounded-full border border-[#E8DFD3] p-1 text-[#647068] hover:text-rose-500 cursor-pointer"
                    >
                      <Heart
                        className={`h-3 w-3 ${favorites.includes(tpl.code) ? "fill-rose-500 text-rose-500" : ""}`}
                      />
                    </button>
                    <Badge variant={tpl.isPremium ? "gold" : "success"}>
                      {tpl.isPremium ? (isLocked ? "Premium (Lock)" : "Premium") : "Gratis"}
                    </Badge>
                  </div>
                </div>

                <p className="mt-1.5 text-xs text-[#647068] line-clamp-2">{tpl.description}</p>
                <p className="mt-1.5 text-[10px] text-[#647068]">
                  Opening: <strong>{OPENING_LABELS[tpl.openingType].label}</strong>
                </p>
              </div>

              <div className="mt-3 flex items-center gap-2 border-t border-[#F3EFEA] pt-3">
                <a
                  href={`/demo/${tpl.code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border border-[#E8DFD3] px-2.5 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F5]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Live Demo
                </a>

                {isLocked ? (
                  <a href="/app/billing/plans" className="flex-1">
                    <Button size="sm" variant="outline" className="w-full h-9 text-xs">
                      <Lock className="h-3 w-3" />
                      Upgrade
                    </Button>
                  </a>
                ) : (
                  <Button
                    size="sm"
                    variant={isCurrent ? "outline" : "default"}
                    disabled={!db || isCurrent || saving}
                    onClick={() => {
                      if (!db) return;
                      setPendingSelect({ def: tpl, db });
                      setApplyPalette(true);
                    }}
                    className="flex-1 h-9 text-xs"
                  >
                    {isCurrent ? "Aktif Saat Ini" : "Pilih Template"}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirmation Modal (Non-destructive switch) */}
      {pendingSelect && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setPendingSelect(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-[#476251]">
                <Sparkles className="h-5 w-5" />
                <h3 className="font-display text-2xl font-semibold text-[#1F2421]">
                  Ganti ke {pendingSelect.def.name}?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingSelect(null)}
                className="rounded-lg p-1 text-[#647068] hover:bg-[#F3EFEA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#647068]">
              Pergantian template bersifat <strong>non-destruktif</strong>. Seluruh foto,
              nama mempelai, jadwal acara, galeri prewedding, daftar tamu, RSVP, dan
              ucapan tetap utuh.
            </p>

            <label className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-3 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={applyPalette}
                onChange={(e) => setApplyPalette(e.target.checked)}
                className="mt-0.5 rounded"
              />
              <span>
                Terapkan palet warna, tipografi, musik default, dan gaya opening bawaan{" "}
                <strong>{pendingSelect.def.name}</strong> (disarankan).
              </span>
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPendingSelect(null)}
              >
                Batal
              </Button>
              <Button
                size="sm"
                isLoading={saving}
                onClick={async () => {
                  await onConfirmSelect(pendingSelect.db, applyPalette);
                  setPendingSelect(null);
                }}
              >
                Konfirmasi &amp; Terapkan
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
