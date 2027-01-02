"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Crown,
  Eye,
  Heart,
  Monitor,
  Play,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from "lucide-react";
import { InvitationRenderer } from "@/components/invitations/invitation-renderer";
import { TemplateThumbnail } from "@/components/invitations/template-thumbnail";
import { getDemoInvitationData } from "@/lib/invitations/demo-fixture";
import type { TemplateDemoMap } from "@/lib/invitations/template-demo-types";
import {
  INVITATION_TEMPLATES,
  OPENING_LABELS,
  TEMPLATE_CATEGORIES,
} from "@/lib/invitations/templates-registry";
import type {
  DesignStyleId,
  TemplateCategoryId,
  TemplateDefinition,
} from "@/lib/invitations/types";

const STYLE_LABELS: { id: DesignStyleId; label: string }[] = [
  { id: "luxury", label: "Luxury" },
  { id: "editorial", label: "Editorial" },
  { id: "cinematic", label: "Cinematic" },
  { id: "floral", label: "Floral" },
  { id: "futuristic", label: "Futuristic" },
  { id: "heritage", label: "Nusantara" },
  { id: "islamic", label: "Islamic" },
  { id: "destination", label: "Destination" },
  { id: "artistic", label: "Artistic" },
  { id: "interactive", label: "Interactive" },
];

export function TemplateGalleryClient({
  demoMap,
}: {
  demoMap?: TemplateDemoMap | null;
}) {
  const [search, setSearch] = useState("");
  const [collection, setCollection] = useState<
    "ALL" | "IMMERSIVE_3D" | "ADVENTURE" | "NEW" | "CORE" | "FAVORITES"
  >("ALL");
  const [category, setCategory] = useState<TemplateCategoryId | "ALL">("ALL");
  const [designStyle, setDesignStyle] = useState<DesignStyleId | "ALL">("ALL");
  const [tierFilter, setTierFilter] = useState<"ALL" | "FREE" | "PREMIUM">("ALL");
  const [interactiveOnly, setInteractiveOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("everafter_favorite_templates");
      if (saved) setFavorites(JSON.parse(saved));
    } catch {
      // Ignore storage unavailable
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
        // Ignore storage unavailable
      }
      return next;
    });
  }

  const [previewTpl, setPreviewTpl] = useState<TemplateDefinition | null>(null);
  const [previewViewport, setPreviewViewport] = useState<"mobile" | "tablet" | "desktop">("mobile");
  const [resetKey, setResetKey] = useState(0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const catStyleMap = new Map(
      TEMPLATE_CATEGORIES.map((c) => [c.id, c.designStyle])
    );
    return INVITATION_TEMPLATES.filter((t) => {
      if (collection === "IMMERSIVE_3D" && t.experienceMode !== "3d-world") return false;
      if (collection === "ADVENTURE" && t.collection !== "adventure") return false;
      if (collection === "NEW" && !t.isNew) return false;
      if (collection === "CORE" && t.isNew) return false;
      if (collection === "FAVORITES" && !favorites.includes(t.code)) return false;
      if (category !== "ALL" && t.categoryId !== category) return false;
      const effectiveStyle = t.designStyle ?? catStyleMap.get(t.categoryId);
      if (designStyle !== "ALL" && effectiveStyle !== designStyle) return false;
      if (tierFilter === "FREE" && t.isPremium) return false;
      if (tierFilter === "PREMIUM" && !t.isPremium) return false;
      if (interactiveOnly && t.interactiveMode === "none") return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        OPENING_LABELS[t.openingType].label.toLowerCase().includes(q)
      );
    });
  }, [search, collection, category, designStyle, tierFilter, interactiveOnly, favorites]);

  const previewBundle = useMemo(() => {
    if (!previewTpl) return null;
    return getDemoInvitationData(previewTpl, demoMap);
  }, [previewTpl, demoMap]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      {/* Header */}
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF1EC] px-3.5 py-1 text-xs font-semibold text-[#476251]">
          <Sparkles className="h-3.5 w-3.5" />
          {INVITATION_TEMPLATES.length} Template Undangan Digital &bull; {TEMPLATE_CATEGORIES.length} Kategori &bull; Termasuk 3D Mansion &amp; Adventure
        </span>
        <h1 className="mt-4 font-display text-4xl font-semibold text-[#1F2421] sm:text-5xl">
          Galeri {INVITATION_TEMPLATES.length} Template Undangan EverAfter
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#647068] sm:text-base">
          Koleksi lengkap 100 desain klasik-luxury, 20 koleksi Adventure &amp; Nature Nusantara, serta
          pengalaman terbaru <strong>Royal Wedding Mansion 3D First-Person Exploration</strong>.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-10 rounded-3xl border border-[#E8DFD3] bg-white p-4 sm:p-6 shadow-xs">
        {/* Collection Switcher */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(
            [
              { id: "ALL", label: `Semua ${INVITATION_TEMPLATES.length} Template` },
              { id: "IMMERSIVE_3D", label: "3D World Mansion (1)" },
              { id: "ADVENTURE", label: "Adventure & Nature (20)" },
              { id: "NEW", label: "Koleksi Terbaru (71)" },
              { id: "CORE", label: "50 Koleksi Awal" },
              { id: "FAVORITES", label: `Favorit (${favorites.length})` },
            ] as const
          ).map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => setCollection(col.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                collection === col.id
                  ? "bg-[#1F2421] text-white"
                  : "bg-[#F3EFEA] text-[#4E5952] hover:bg-[#E8DFD3]"
              }`}
            >
              {col.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-[1.5fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama template, gaya, adat, atau animasi (mis. Royal Palace, Lampung, Quran)..."
              className="h-11 w-full rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] pl-10 pr-4 text-sm outline-none focus:border-[#5C7C67]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: "Semua (121)" },
                { id: "FREE", label: "Gratis (24)" },
                { id: "PREMIUM", label: "Premium (97)" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTierFilter(f.id)}
                className={`h-11 rounded-2xl px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  tierFilter === f.id
                    ? "bg-[#5C7C67] text-white"
                    : "border border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421] hover:bg-[#EFEAE2]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setInteractiveOnly((v) => !v)}
            className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-semibold transition-colors cursor-pointer ${
              interactiveOnly
                ? "bg-[#B08D57] text-white"
                : "border border-[#E8DFD3] bg-[#FAF8F5] text-[#1F2421] hover:bg-[#EFEAE2]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Pengalaman Interaktif
          </button>
        </div>

        {/* Design Style Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#647068] mr-1">Gaya:</span>
          <button
            type="button"
            onClick={() => setDesignStyle("ALL")}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
              designStyle === "ALL"
                ? "bg-[#5C7C67] text-white"
                : "bg-[#FAF8F5] border border-[#E8DFD3] text-[#4E5952]"
            }`}
          >
            Semua Gaya
          </button>
          {STYLE_LABELS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setDesignStyle(st.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                designStyle === st.id
                  ? "bg-[#5C7C67] text-white"
                  : "bg-[#FAF8F5] border border-[#E8DFD3] text-[#4E5952]"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {/* 20 Category Filter Pills */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              category === "ALL"
                ? "bg-[#1F2421] text-white"
                : "bg-[#F3EFEA] text-[#4E5952] hover:bg-[#E8DFD3]"
            }`}
          >
            Semua Kategori (121)
          </button>
          {TEMPLATE_CATEGORIES.map((cat) => {
            const count = INVITATION_TEMPLATES.filter((t) => t.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  category === cat.id
                    ? "bg-[#5C7C67] text-white"
                    : "bg-[#F3EFEA] text-[#4E5952] hover:bg-[#E8DFD3]"
                }`}
              >
                {cat.code}. {cat.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-[#647068]">
          <span>
            Menampilkan <strong>{filtered.length}</strong> dari 121 template undangan
          </span>
          {(search ||
            collection !== "ALL" ||
            category !== "ALL" ||
            designStyle !== "ALL" ||
            tierFilter !== "ALL" ||
            interactiveOnly) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCollection("ALL");
                setCategory("ALL");
                setDesignStyle("ALL");
                setTierFilter("ALL");
                setInteractiveOnly(false);
              }}
              className="font-semibold text-[#5C7C67] hover:underline cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Grid of Templates */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#E8DFD3] bg-white p-12 text-center">
          <p className="text-base font-semibold text-[#1F2421]">
            Tidak ada template yang cocok dengan pencarian Anda.
          </p>
          <p className="mt-1 text-sm text-[#647068]">
            Coba kata kunci lain atau tampilkan semua kategori.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tpl) => (
            <div
              key={tpl.code}
              className="flex flex-col justify-between rounded-3xl border border-[#E8DFD3] bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div>
                <TemplateThumbnail template={tpl} demoMap={demoMap} />

                <div className="mt-4 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647068]">
                      {tpl.categoryLabel}
                    </p>
                    <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#1F2421]">
                      {tpl.name}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(tpl.code)}
                      aria-label={favorites.includes(tpl.code) ? "Hapus favorit" : "Simpan favorit"}
                      className="rounded-full border border-[#E8DFD3] p-1.5 text-[#647068] hover:text-rose-500 cursor-pointer"
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${favorites.includes(tpl.code) ? "fill-rose-500 text-rose-500" : ""}`}
                      />
                    </button>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        tpl.isPremium
                          ? "bg-[#FBF3E2] text-[#8E6A2C]"
                          : "bg-[#EBF1EC] text-[#476251]"
                      }`}
                    >
                      {tpl.isPremium && <Crown className="h-3 w-3" />}
                      {tpl.isPremium ? "Premium" : "Gratis"}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#647068] line-clamp-2">
                  {tpl.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-lg bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-medium text-[#4E5952] border border-[#EFEAE2]">
                    Opening: {OPENING_LABELS[tpl.openingType].label}
                  </span>
                  {tpl.tags.slice(0, 2).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-medium text-[#647068] border border-[#EFEAE2]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#F3EFEA] pt-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewTpl(tpl);
                    setPreviewViewport("mobile");
                    setResetKey((k) => k + 1);
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E8DFD3] px-2.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>
                <Link
                  href={`/demo/${tpl.code}`}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#5C7C67]/40 bg-[#EBF1EC]/50 px-2.5 py-2 text-xs font-semibold text-[#476251] hover:bg-[#EBF1EC]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Demo
                </Link>
                <Link
                  href={`/register?template=${encodeURIComponent(tpl.code)}`}
                  className="inline-flex items-center justify-center rounded-xl bg-[#5C7C67] px-2.5 py-2 text-xs font-semibold text-white hover:bg-[#476251]"
                >
                  Gunakan
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Preview Modal (Zero-iframe CSP-safe containment) */}
      {previewTpl && previewBundle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-xs"
          onClick={() => setPreviewTpl(null)}
        >
          <div
            className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-[#E8DFD3] bg-[#FAF8F5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DFD3] bg-white px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647068]">
                  {previewTpl.categoryLabel} &bull; {previewTpl.isPremium ? "Premium" : "Gratis"}
                </p>
                <h3 className="font-display text-xl font-semibold text-[#1F2421]">
                  {previewTpl.name}
                </h3>
              </div>

              <div className="hidden sm:flex items-center gap-1 rounded-xl bg-[#F3EFEA] p-1">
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
                      onClick={() => setPreviewViewport(vp.id as typeof previewViewport)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        previewViewport === vp.id
                          ? "bg-white text-[#1F2421] shadow-xs"
                          : "text-[#647068] hover:text-[#1F2421]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {vp.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResetKey((k) => k + 1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E8DFD3] px-3 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Ulang Opening</span>
                </button>
                <Link
                  href={`/demo/${previewTpl.code}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#5C7C67] px-3 py-2 text-xs font-semibold text-[#5C7C67] hover:bg-[#EBF1EC]"
                >
                  Buka Full Demo
                </Link>
                <Link
                  href={`/register?template=${encodeURIComponent(previewTpl.code)}`}
                  className="inline-flex items-center rounded-xl bg-[#5C7C67] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#476251]"
                >
                  Gunakan Template
                </Link>
                <button
                  type="button"
                  onClick={() => setPreviewTpl(null)}
                  aria-label="Tutup preview"
                  className="rounded-xl p-2 text-[#647068] hover:bg-[#F3EFEA] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-hidden bg-[#EAE5DD] p-3 sm:p-5">
              <div
                className={`h-full overflow-hidden rounded-3xl border-4 border-[#1F2421] bg-white shadow-2xl transition-all duration-300 ${
                  previewViewport === "mobile"
                    ? "w-full max-w-[390px]"
                    : previewViewport === "tablet"
                      ? "w-full max-w-[768px]"
                      : "w-full rounded-2xl border"
                }`}
              >
                <InvitationRenderer
                  template={previewTpl}
                  data={previewBundle.data}
                  studioConfig={previewBundle.studioConfig}
                  personalizedGuest={previewBundle.personalizedGuest}
                  mode="demo"
                  contained
                  viewportHint={previewViewport}
                  openingResetKey={resetKey}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
