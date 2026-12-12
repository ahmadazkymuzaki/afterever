"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Palette, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FileUploadField } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface MoodboardDTO {
  id: string;
  category: string;
  title: string;
  imageUrl: string | null;
  colorHex: string | null;
  sourceUrl: string | null;
  notes: string | null;
}

const CATEGORIES: Record<string, string> = {
  DECORATION: "Dekorasi",
  THEME: "Tema Pernikahan",
  COLOR_PALETTE: "Palet Warna",
  OUTFIT: "Inspirasi Busana",
  MAKEUP: "Referensi Makeup",
  VENUE: "Referensi Venue",
  FLOWERS: "Rangkaian Bunga",
};

export function MoodboardClient({
  initialItems,
}: {
  initialItems: MoodboardDTO[];
}) {
  const [items, setItems] = useState<MoodboardDTO[]>(initialItems);
  const [filter, setFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState("DECORATION");
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [colorHex, setColorHex] = useState("#5C7C67");
  const [sourceUrl, setSourceUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (filter === "ALL") return items;
    return items.filter((i) => i.category === filter);
  }, [items, filter]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/moodboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title,
          imageUrl: imageUrl || null,
          colorHex: category === "COLOR_PALETTE" ? colorHex : null,
          sourceUrl: sourceUrl || null,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setItems((prev) => [data.item, ...prev]);
      setTitle("");
      setImageUrl("");
      setSourceUrl("");
      setNotes("");
      setModalOpen(false);
      toast.success("Inspirasi ditambahkan ke moodboard.");
    } catch {
      toast.error("Gagal menambah moodboard.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/moodboard/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== id));
      toast.success("Item dihapus.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            className={cn(
              "rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer",
              filter === "ALL"
                ? "bg-[#5C7C67] text-white"
                : "border border-[#E8DFD3] bg-white text-[#647068]"
            )}
          >
            Semua
          </button>
          {Object.entries(CATEGORIES).map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer",
                filter === k
                  ? "bg-[#5C7C67] text-white"
                  : "border border-[#E8DFD3] bg-white text-[#647068]"
              )}
            >
              {v}
            </button>
          ))}
        </div>

        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Tambah Inspirasi
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Palette}
          title="Moodboard Masih Kosong"
          description="Simpan foto referensi dekorasi, palet warna, bunga, busana, dan makeup bersama pasangan."
          action={<Button onClick={() => setModalOpen(true)}>Tambah Inspirasi</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((item) => (
            <Card key={item.id} className="overflow-hidden flex flex-col justify-between">
              <div>
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-44 w-full object-cover"
                  />
                ) : item.colorHex ? (
                  <div
                    className="h-32 w-full flex items-end justify-end p-3"
                    style={{ backgroundColor: item.colorHex }}
                  >
                    <span className="rounded-lg bg-white/90 px-2 py-0.5 text-xs font-mono">
                      {item.colorHex}
                    </span>
                  </div>
                ) : null}

                <div className="p-4">
                  <Badge variant="secondary">
                    {CATEGORIES[item.category] ?? item.category}
                  </Badge>
                  <h3 className="mt-2 text-sm font-semibold">{item.title}</h3>
                  {item.notes && (
                    <p className="mt-1 text-xs text-[#647068]">{item.notes}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#EFEAE2] px-4 py-2.5">
                {item.sourceUrl ? (
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#5C7C67] hover:underline"
                  >
                    Referensi <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span />
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleDelete(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>Tambah Inspirasi Moodboard</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Kategori</Label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {Object.entries(CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Judul Inspirasi *</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {category === "COLOR_PALETTE" && (
              <div className="space-y-1.5">
                <Label>Pilih Warna Hex</Label>
                <div className="flex items-center gap-3">
                  <Input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="w-16 p-1"
                  />
                  <Input
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Foto Inspirasi</Label>
              <FileUploadField
                module="MOODBOARD"
                value={imageUrl}
                onChange={setImageUrl}
                label="Unggah Gambar Inspirasi"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Link Sumber (Opsional)</Label>
              <Input
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Catatan</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={saving}>
                Simpan Inspirasi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
