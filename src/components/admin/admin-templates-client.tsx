"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  EMPTY_DEMO_SLOT_CONFIG,
  GLOBAL_DEMO_TEMPLATE_CODE,
  isConfiguredSlot,
  resolveTemplateDemoMedia,
  type DemoGalleryItem,
  type TemplateDemoMap,
  type TemplateDemoSlotConfig,
} from "@/lib/invitations/template-demo-types";
import type { TemplateCategoryMeta, TemplateDefinition } from "@/lib/invitations/types";

interface AdminTemplateSummary {
  code: string;
  name: string;
  categoryId: string;
  categoryLabel: string;
  isPremium: boolean;
  isNew?: boolean;
  renderEngine?: string;
  palette: TemplateDefinition["palette"];
}

interface AdminTemplatesClientProps {
  templates: AdminTemplateSummary[];
  categories: Pick<TemplateCategoryMeta, "id" | "label">[];
  initialDemoMap: TemplateDemoMap;
  initialStats: {
    totalAssets: number;
    totalBytes: number;
  };
}

type SingleSlotKey =
  | "coverImageUrl"
  | "thumbnailUrl"
  | "partner1PhotoUrl"
  | "partner2PhotoUrl"
  | "story1PhotoUrl"
  | "story2PhotoUrl"
  | "qrisImageUrl";

const SINGLE_SLOTS: Array<{
  key: SingleSlotKey;
  label: string;
  hint: string;
  aspectClass: string;
}> = [
  {
    key: "coverImageUrl",
    label: "Foto Sampul / Hero Utama",
    hint: "Muncul di layar pembuka (Cover), Hero, dan penutup undangan.",
    aspectClass: "aspect-[16/10]",
  },
  {
    key: "thumbnailUrl",
    label: "Thumbnail Katalog (Opsional)",
    hint: "Jika dikosongkan, otomatis mengikuti Foto Sampul / Hero Utama.",
    aspectClass: "aspect-[4/3]",
  },
  {
    key: "partner1PhotoUrl",
    label: "Foto Mempelai Pria (The Groom)",
    hint: "Potret mempelai pria (disarankan rasio vertikal 3:4).",
    aspectClass: "aspect-[3/4]",
  },
  {
    key: "partner2PhotoUrl",
    label: "Foto Mempelai Wanita (The Bride)",
    hint: "Potret mempelai wanita (disarankan rasio vertikal 3:4).",
    aspectClass: "aspect-[3/4]",
  },
  {
    key: "story1PhotoUrl",
    label: "Foto Cerita Cinta 1 (Love Story)",
    hint: "Foto bab pertama perjalanan cinta (Our Story).",
    aspectClass: "aspect-[4/3]",
  },
  {
    key: "story2PhotoUrl",
    label: "Foto Cerita Cinta 2 (Love Story)",
    hint: "Foto bab kedua perjalanan menuju pelaminan.",
    aspectClass: "aspect-[4/3]",
  },
  {
    key: "qrisImageUrl",
    label: "Gambar QRIS Demo",
    hint: "Contoh kode QRIS pada bagian Amplop Digital / Titip Hadiah.",
    aspectClass: "aspect-square",
  },
];

function cloneSlot(slot?: TemplateDemoSlotConfig | null): TemplateDemoSlotConfig {
  if (!slot) {
    return { ...EMPTY_DEMO_SLOT_CONFIG, gallery: [] };
  }
  return {
    ...slot,
    gallery: slot.gallery.map((g) => ({ ...g })),
  };
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function AdminTemplatesClient({
  templates,
  categories,
  initialDemoMap,
  initialStats,
}: AdminTemplatesClientProps) {
  const [demoMap, setDemoMap] = useState<TemplateDemoMap>(initialDemoMap);
  const [stats, setStats] = useState(initialStats);
  const [selectedCode, setSelectedCode] = useState<string>(GLOBAL_DEMO_TEMPLATE_CODE);
  const [draft, setDraft] = useState<TemplateDemoSlotConfig>(() =>
    cloneSlot(initialDemoMap.global)
  );
  const [dirty, setDirty] = useState(false);
  const [autoSaveOnUpload, setAutoSaveOnUpload] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "CUSTOM" | "INHERITED">("ALL");

  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.code === selectedCode) ?? null,
    [templates, selectedCode]
  );

  const isGlobalSelected = selectedCode === GLOBAL_DEMO_TEMPLATE_CODE;

  function selectTarget(code: string, sourceMap: TemplateDemoMap = demoMap) {
    setSelectedCode(code);
    const nextSlot =
      code === GLOBAL_DEMO_TEMPLATE_CODE
        ? sourceMap.global
        : sourceMap.byTemplate[code] ?? EMPTY_DEMO_SLOT_CONFIG;
    setDraft(cloneSlot(nextSlot));
    setDirty(false);
  }

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (categoryFilter !== "ALL" && tpl.categoryId !== categoryFilter) return false;
      const hasCustom = isConfiguredSlot(demoMap.byTemplate[tpl.code]);
      if (statusFilter === "CUSTOM" && !hasCustom) return false;
      if (statusFilter === "INHERITED" && hasCustom) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.code.toLowerCase().includes(q) ||
        tpl.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [templates, search, categoryFilter, statusFilter, demoMap]);

  const customCount = useMemo(
    () =>
      Object.values(demoMap.byTemplate).filter((cfg) => isConfiguredSlot(cfg)).length,
    [demoMap]
  );

  const globalConfigured = isConfiguredSlot(demoMap.global);

  const resolvedPreview = useMemo(() => {
    const previewMap: TemplateDemoMap = isGlobalSelected
      ? { global: draft, byTemplate: {} }
      : {
          global: demoMap.global,
          byTemplate: { ...demoMap.byTemplate, [selectedCode]: draft },
        };
    const dummyTpl = activeTemplate ?? {
      code: GLOBAL_DEMO_TEMPLATE_CODE,
      name: "Default Global",
      palette: {
        background: "#F6F3EE",
        surface: "#FFFFFF",
        primary: "#928573",
        secondary: "#B3A99C",
        text: "#303333",
        mutedText: "#6A5D4C",
        buttonBg: "#928573",
        buttonText: "#FFFFFF",
        border: "#E1D6C7",
      },
    };
    return resolveTemplateDemoMedia(dummyTpl, previewMap);
  }, [isGlobalSelected, draft, demoMap, selectedCode, activeTemplate]);

  async function persistConfig(targetCode: string, nextDraft: TemplateDemoSlotConfig) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/template-demos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateCode: targetCode,
          coverImageUrl: nextDraft.coverImageUrl,
          thumbnailUrl: nextDraft.thumbnailUrl,
          partner1PhotoUrl: nextDraft.partner1PhotoUrl,
          partner2PhotoUrl: nextDraft.partner2PhotoUrl,
          story1PhotoUrl: nextDraft.story1PhotoUrl,
          story2PhotoUrl: nextDraft.story2PhotoUrl,
          qrisImageUrl: nextDraft.qrisImageUrl,
          gallery: nextDraft.gallery,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan konfigurasi foto demo.");
      setDemoMap(data.demoMap);
      setDirty(false);
      toast.success(
        targetCode === GLOBAL_DEMO_TEMPLATE_CODE
          ? "Foto demo Default Global berhasil disimpan."
          : `Foto demo template "${activeTemplate?.name || targetCode}" berhasil disimpan.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan konfigurasi.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadImageFile(file: File): Promise<{ id: string; url: string; sizeBytes: number }> {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/template-demos/upload", {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Gagal mengunggah gambar.");
    }
    setStats((prev) => ({
      totalAssets: prev.totalAssets + 1,
      totalBytes: prev.totalBytes + (Number(data.sizeBytes) || 0),
    }));
    return data;
  }

  async function handleSingleSlotUpload(slotKey: SingleSlotKey, file: File | null) {
    if (!file) return;
    setUploadingSlot(slotKey);
    try {
      const uploaded = await uploadImageFile(file);
      const nextDraft: TemplateDemoSlotConfig = {
        ...draft,
        [slotKey]: uploaded.url,
      };
      setDraft(nextDraft);
      if (autoSaveOnUpload) {
        await persistConfig(selectedCode, nextDraft);
      } else {
        setDirty(true);
        toast.success("Foto berhasil diunggah. Klik Simpan Pengaturan untuk menerapkannya.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah foto.");
    } finally {
      setUploadingSlot(null);
    }
  }

  async function handleClearSingleSlot(slotKey: SingleSlotKey) {
    const nextDraft: TemplateDemoSlotConfig = {
      ...draft,
      [slotKey]: null,
    };
    setDraft(nextDraft);
    if (autoSaveOnUpload) {
      await persistConfig(selectedCode, nextDraft);
    } else {
      setDirty(true);
    }
  }

  async function handleGalleryFilesUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploadingSlot("gallery");
    try {
      const added: DemoGalleryItem[] = [];
      for (const file of Array.from(files)) {
        const uploaded = await uploadImageFile(file);
        const cleanCaption = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
        added.push({
          id: uploaded.id,
          url: uploaded.url,
          caption: cleanCaption || null,
        });
      }
      const nextGallery = [...draft.gallery, ...added].slice(0, 24);
      const nextDraft: TemplateDemoSlotConfig = {
        ...draft,
        gallery: nextGallery,
      };
      setDraft(nextDraft);
      if (autoSaveOnUpload) {
        await persistConfig(selectedCode, nextDraft);
      } else {
        setDirty(true);
        toast.success(`${added.length} foto galeri diunggah.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah foto galeri.");
    } finally {
      setUploadingSlot(null);
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  }

  function updateGalleryCaption(index: number, caption: string) {
    setDraft((prev) => {
      const copy = prev.gallery.map((g, idx) =>
        idx === index ? { ...g, caption: caption || null } : g
      );
      return { ...prev, gallery: copy };
    });
    setDirty(true);
  }

  function moveGalleryItem(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= draft.gallery.length) return;
    setDraft((prev) => {
      const copy = [...prev.gallery];
      const [item] = copy.splice(index, 1);
      if (item) copy.splice(target, 0, item);
      return { ...prev, gallery: copy };
    });
    setDirty(true);
  }

  async function removeGalleryItem(index: number) {
    const nextGallery = draft.gallery.filter((_, idx) => idx !== index);
    const nextDraft: TemplateDemoSlotConfig = {
      ...draft,
      gallery: nextGallery,
    };
    setDraft(nextDraft);
    if (autoSaveOnUpload) {
      await persistConfig(selectedCode, nextDraft);
    } else {
      setDirty(true);
    }
  }

  async function handleResetConfig() {
    setResetting(true);
    try {
      const res = await fetch(
        `/api/admin/template-demos?templateCode=${encodeURIComponent(selectedCode)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mereset foto demo.");
      setDemoMap(data.demoMap);
      selectTarget(selectedCode, data.demoMap);
      toast.success(
        isGlobalSelected
          ? "Seluruh foto Default Global telah dikosongkan."
          : `Override foto "${activeTemplate?.name || selectedCode}" dihapus (kembali mengikuti Default Global).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mereset konfigurasi.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Stats Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-[#647068]">Total Template Undangan</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1F2421]">
            {templates.length} Template
          </p>
          <p className="mt-0.5 text-[11px] text-[#647068]">
            Bebas dari ketergantungan folder /public/demo
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#647068]">Foto Demo Default Global</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-display text-2xl font-semibold text-[#1F2421]">
              {globalConfigured ? "Aktif" : "Belum Diatur"}
            </span>
            <Badge
              className={
                globalConfigured
                  ? "bg-[#EBF1EC] text-[#476251]"
                  : "bg-amber-100 text-amber-800"
              }
            >
              {globalConfigured ? "Terkonfigurasi" : "Placeholder SVG"}
            </Badge>
          </div>
          <p className="mt-0.5 text-[11px] text-[#647068]">
            Otomatis dipakai semua template tanpa override
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#647068]">Override Khusus Per Template</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1F2421]">
            {customCount} Template
          </p>
          <p className="mt-0.5 text-[11px] text-[#647068]">
            Memiliki foto sampul/mempelai/galeri tersendiri
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#647068]">Storage Media Demo</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1F2421]">
            {stats.totalAssets} File ({formatBytes(stats.totalBytes)})
          </p>
          <p className="mt-0.5 text-[11px] text-[#647068]">
            Tersimpan aman di STORAGE_ROOT + cache WebP
          </p>
        </Card>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        {/* Left Sidebar: Global Default + Searchable Template List */}
        <Card className="p-4 space-y-4 lg:sticky lg:top-6">
          {/* Global Default Selector Button */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#647068]">
              1. Pengaturan Utama
            </p>
            <button
              type="button"
              onClick={() => selectTarget(GLOBAL_DEMO_TEMPLATE_CODE)}
              className={`w-full rounded-xl border p-3 text-left transition-all cursor-pointer ${
                isGlobalSelected
                  ? "border-[#5C7C67] bg-[#EBF1EC]/80 shadow-xs"
                  : "border-[#E8DFD3] bg-white hover:bg-[#FAF8F5]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F2421]">
                  <Globe className="h-4 w-4 text-[#5C7C67]" />
                  Default Global
                </span>
                <Badge
                  className={
                    globalConfigured
                      ? "bg-[#5C7C67] text-white"
                      : "bg-stone-100 text-stone-600"
                  }
                >
                  {globalConfigured ? "Terisi" : "Kosong"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-[#647068]">
                Set foto demo bawaan untuk seluruh {templates.length} template sekaligus.
              </p>
            </button>
          </div>

          {/* Per-Template Override Selector */}
          <div className="border-t border-[#EFEAE2] pt-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647068]">
                2. Override Per Template
              </p>
              <span className="text-[11px] text-[#647068]">
                {filteredTemplates.length} tampil
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#647068]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau kode template..."
                className="pl-8 h-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 rounded-lg border border-[#E2DAD0] bg-white px-2 text-xs text-[#1F2421]"
              >
                <option value="ALL">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | "CUSTOM" | "INHERITED")
                }
                className="h-8 rounded-lg border border-[#E2DAD0] bg-white px-2 text-xs text-[#1F2421]"
              >
                <option value="ALL">Semua Status</option>
                <option value="CUSTOM">Foto Khusus ({customCount})</option>
                <option value="INHERITED">Ikut Global</option>
              </select>
            </div>

            <div className="max-h-[480px] overflow-y-auto space-y-1.5 pr-1">
              {filteredTemplates.map((tpl) => {
                const active = selectedCode === tpl.code;
                const hasCustom = isConfiguredSlot(demoMap.byTemplate[tpl.code]);
                return (
                  <button
                    key={tpl.code}
                    type="button"
                    onClick={() => selectTarget(tpl.code)}
                    className={`w-full rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[#5C7C67] bg-[#EBF1EC]/80"
                        : "border-transparent hover:border-[#E8DFD3] hover:bg-[#FAF8F5]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-semibold text-[#1F2421]">
                        {tpl.name}
                      </span>
                      {hasCustom ? (
                        <span className="shrink-0 rounded-full bg-[#5C7C67]/15 px-2 py-0.5 text-[10px] font-semibold text-[#476251]">
                          Custom
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] text-[#8B948E]">
                          Global
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#647068]">
                      <span className="truncate">{tpl.categoryLabel}</span>
                      <span>&bull;</span>
                      <code className="text-[10px]">{tpl.code}</code>
                    </div>
                  </button>
                );
              })}

              {filteredTemplates.length === 0 && (
                <p className="py-6 text-center text-xs text-[#647068]">
                  Tidak ada template yang cocok dengan pencarian.
                </p>
              )}
            </div>
          </div>
        </Card>

        {/* Right Content: Slot Uploads & Gallery Manager */}
        <div className="space-y-6">
          <Card className="p-5 sm:p-6 space-y-5">
            {/* Editor Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAE2] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl font-semibold text-[#1F2421]">
                    {isGlobalSelected
                      ? "Foto Demo Default Global"
                      : activeTemplate?.name || selectedCode}
                  </h2>
                  <Badge className="bg-[#F3EFEA] text-[#476251]">
                    {isGlobalSelected ? "Berlaku ke Semua Template" : selectedCode}
                  </Badge>
                  {!isGlobalSelected && activeTemplate && (
                    <Badge className="bg-stone-100 text-stone-700">
                      {activeTemplate.categoryLabel}
                    </Badge>
                  )}
                  {dirty && (
                    <Badge className="bg-amber-100 text-amber-800">
                      Belum Disimpan
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#647068]">
                  {isGlobalSelected
                    ? "Unggah foto demo standar platform di bawah ini. Seluruh template di halaman Katalog, Landing Page, Studio, dan /demo/[code] otomatis memakai foto ini kecuali di-override per template."
                    : "Slot foto yang Anda unggah di sini khusus berlaku untuk template ini. Slot yang dibiarkan kosong otomatis mewarisi foto dari Default Global."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isGlobalSelected && (
                  <a
                    href={`/demo/${selectedCode}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DAD0] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F5]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Lihat Live Demo
                  </a>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetConfig}
                  disabled={resetting || saving}
                  className="text-xs"
                >
                  {resetting ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {isGlobalSelected ? "Kosongkan Global" : "Reset ke Global"}
                </Button>

                <Button
                  type="button"
                  onClick={() => persistConfig(selectedCode, draft)}
                  disabled={saving}
                  className="text-xs"
                >
                  {saving ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Simpan Pengaturan
                </Button>
              </div>
            </div>

            {/* Auto-save toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer text-[#1F2421] font-medium">
                <input
                  type="checkbox"
                  checked={autoSaveOnUpload}
                  onChange={(e) => setAutoSaveOnUpload(e.target.checked)}
                  className="h-4 w-4 accent-[#5C7C67] rounded"
                />
                Simpan otomatis ke database setiap kali selesai upload / hapus foto
              </label>
              <span className="text-[11px] text-[#647068]">
                Format: JPG, PNG, WebP, GIF &bull; Auto-resize WebP (480w / 960w / 1600w)
              </span>
            </div>

            {/* Single Photo Slots Grid */}
            <div>
              <h3 className="text-sm font-semibold text-[#1F2421] mb-3">
                Slot Foto Utama
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {SINGLE_SLOTS.map((slot) => {
                  const directUrl = draft[slot.key];
                  const inheritedUrl = !isGlobalSelected
                    ? demoMap.global[slot.key]
                    : null;
                  const previewUrl = resolvedPreview[slot.key];
                  const isUploading = uploadingSlot === slot.key;

                  return (
                    <div
                      key={slot.key}
                      className="flex flex-col justify-between rounded-2xl border border-[#E8DFD3] bg-white p-3.5 shadow-2xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <p className="text-xs font-semibold text-[#1F2421]">
                              {slot.label}
                            </p>
                            <p className="text-[11px] text-[#647068] leading-snug mt-0.5">
                              {slot.hint}
                            </p>
                          </div>
                          {directUrl ? (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#EBF1EC] px-2 py-0.5 text-[10px] font-semibold text-[#476251]">
                              <CheckCircle2 className="h-3 w-3" />
                              {isGlobalSelected ? "Global" : "Custom"}
                            </span>
                          ) : inheritedUrl ? (
                            <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              Ikut Global
                            </span>
                          ) : (
                            <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-600">
                              Placeholder
                            </span>
                          )}
                        </div>

                        <div
                          className={`relative w-full overflow-hidden rounded-xl border border-[#EFEAE2] bg-[#F7F4EF] ${slot.aspectClass}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewUrl}
                            alt={slot.label}
                            className="h-full w-full object-cover"
                          />
                          {isUploading && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-white text-xs font-medium">
                              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                              Mengunggah...
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#EFEAE2] cursor-pointer">
                          <Upload className="h-3.5 w-3.5 text-[#5C7C67]" />
                          {directUrl ? "Ganti Foto" : "Upload Foto"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="hidden"
                            disabled={isUploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              void handleSingleSlotUpload(slot.key, file);
                              e.currentTarget.value = "";
                            }}
                          />
                        </label>

                        {directUrl && (
                          <button
                            type="button"
                            onClick={() => void handleClearSingleSlot(slot.key)}
                            title="Hapus foto dari slot ini"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Multi-Photo Gallery Section */}
            <div className="border-t border-[#EFEAE2] pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#1F2421]">
                    Galeri Foto Prewedding Demo ({draft.gallery.length}/24)
                  </h3>
                  <p className="text-xs text-[#647068]">
                    {isGlobalSelected
                      ? "Daftar foto galeri demo bawaan (digunakan pada Marquee Slider, Galeri, dan Lightbox)."
                      : draft.gallery.length === 0 && demoMap.global.gallery.length > 0
                        ? `Saat ini mewarisi ${demoMap.global.gallery.length} foto dari Galeri Default Global. Upload foto di bawah jika ingin menggantinya khusus untuk template ini.`
                        : "Upload satu atau beberapa foto sekaligus untuk galeri khusus template ini."}
                  </p>
                </div>

                <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#5C7C67] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#476251] cursor-pointer">
                  {uploadingSlot === "gallery" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  Upload Foto Galeri (Bisa Banyak)
                  <input
                    ref={galleryInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={uploadingSlot === "gallery"}
                    onChange={(e) => void handleGalleryFilesUpload(e.target.files)}
                  />
                </label>
              </div>

              {draft.gallery.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {draft.gallery.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="rounded-2xl border border-[#E8DFD3] bg-white p-3 space-y-2.5"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F7F4EF]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={item.caption || `Galeri ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-2 top-2 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                          #{idx + 1}
                        </span>
                      </div>

                      <Input
                        value={item.caption ?? ""}
                        onChange={(e) => updateGalleryCaption(idx, e.target.value)}
                        placeholder="Caption foto (opsional)..."
                        className="h-8 text-xs"
                      />

                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveGalleryItem(idx, -1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2DAD0] text-[#1F2421] disabled:opacity-35 hover:bg-[#FAF8F5] cursor-pointer"
                            title="Geser maju"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.gallery.length - 1}
                            onClick={() => moveGalleryItem(idx, 1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2DAD0] text-[#1F2421] disabled:opacity-35 hover:bg-[#FAF8F5] cursor-pointer"
                            title="Geser mundur"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => void removeGalleryItem(idx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#D8CFC2] bg-[#FAF8F5] px-4 py-8 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-[#5C7C67]/70" />
                  <p className="mt-2 text-xs font-medium text-[#1F2421]">
                    {isGlobalSelected
                      ? "Belum ada foto galeri Default Global yang diunggah."
                      : demoMap.global.gallery.length > 0
                        ? `Menggunakan ${demoMap.global.gallery.length} foto galeri dari Default Global.`
                        : "Belum ada foto galeri khusus untuk template ini."}
                  </p>
                  <p className="mt-1 text-[11px] text-[#647068]">
                    Klik tombol &ldquo;Upload Foto Galeri&rdquo; di kanan atas untuk memilih banyak foto sekaligus.
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
