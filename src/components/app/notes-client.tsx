"use client";

import { useMemo, useState } from "react";
import { Clock, Edit2, Pin, Plus, Search, StickyNote, Trash2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTimeID } from "@/lib/utils";

export interface NoteDTO {
  id: string;
  title: string;
  content: string;
  category: string;
  isPinned: boolean;
  updatedAt: string;
  author: { name: string } | null;
}

export interface ActivityDTO {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  user: { name: string } | null;
}

const NOTE_CATS: Record<string, string> = {
  DECISION: "Keputusan Penting",
  FAMILY: "Diskusi Keluarga",
  VENDOR: "Diskusi Vendor",
  IDEA: "Ide Pernikahan",
  GENERAL: "Umum",
};

export function NotesClient({
  initialNotes,
  activities,
}: {
  initialNotes: NoteDTO[];
  activities: ActivityDTO[];
}) {
  const [notes, setNotes] = useState<NoteDTO[]>(initialNotes);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NoteDTO | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("IDEA");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filterCat !== "ALL" && n.category !== filterCat) return false;
        if (
          q &&
          !n.title.toLowerCase().includes(q) &&
          !n.content.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
  }, [notes, search, filterCat]);

  function openNew() {
    setEditing(null);
    setTitle("");
    setCategory("IDEA");
    setContent("");
    setIsPinned(false);
    setModalOpen(true);
  }

  function openEdit(n: NoteDTO) {
    setEditing(n);
    setTitle(n.title);
    setCategory(n.category);
    setContent(n.content);
    setIsPinned(n.isPinned);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/notes/${editing.id}` : "/api/notes",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, category, content, isPinned }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setNotes((prev) =>
          prev.map((n) => (n.id === editing.id ? data.note : n))
        );
        toast.success("Catatan diperbarui.");
      } else {
        setNotes((prev) => [data.note, ...prev]);
        toast.success("Catatan ditambahkan.");
      }
      setModalOpen(false);
    } catch {
      toast.error("Gagal menyimpan catatan.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(n: NoteDTO) {
    const res = await fetch(`/api/notes/${n.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !n.isPinned }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotes((prev) => prev.map((item) => (item.id === n.id ? data.note : item)));
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (res.ok) {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      toast.success("Catatan dihapus.");
    }
  }

  return (
    <Tabs defaultValue="notes">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="notes">Catatan Bersama ({notes.length})</TabsTrigger>
          <TabsTrigger value="activity">
            Riwayat Aktivitas ({activities.length})
          </TabsTrigger>
        </TabsList>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tulis Catatan
        </Button>
      </div>

      <TabsContent value="notes" className="space-y-5">
        <Card className="p-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
              <Input
                placeholder="Cari judul atau isi catatan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
            >
              <option value="ALL">Semua Kategori</option>
              {Object.entries(NOTE_CATS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </div>
        </Card>

        {filtered.length === 0 ? (
          <EmptyState
            icon={StickyNote}
            title="Belum Ada Catatan Bersama"
            description="Catat hasil diskusi keluarga, keputusan penting, ide pernikahan, atau poin pertemuan vendor."
            action={<Button onClick={openNew}>Tulis Catatan Pertama</Button>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((n) => (
              <Card
                key={n.id}
                className={`p-5 flex flex-col justify-between ${
                  n.isPinned ? "border-[#5C7C67] bg-[#EBF1EC]/25" : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="secondary">
                      {NOTE_CATS[n.category] ?? n.category}
                    </Badge>
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => togglePin(n)}
                        title={n.isPinned ? "Lepas pin" : "Sematkan"}
                      >
                        <Pin
                          className={`h-3.5 w-3.5 ${
                            n.isPinned ? "text-[#5C7C67] fill-current" : ""
                          }`}
                        />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(n)}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDelete(n.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                  <h3 className="mt-2.5 text-base font-semibold">{n.title}</h3>
                  <p className="mt-2 whitespace-pre-line text-sm text-[#647068]">
                    {n.content}
                  </p>
                </div>
                <p className="mt-4 border-t border-[#EFEAE2] pt-2.5 text-[11px] text-[#647068]">
                  {n.author?.name ?? "Pasangan"} · {formatDateTimeID(n.updatedAt)}
                </p>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="activity">
        <Card className="divide-y divide-[#EFEAE2]">
          {activities.map((a) => (
            <div key={a.id} className="flex items-center justify-between p-4 text-sm">
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-[#5C7C67]" />
                <div>
                  <p className="font-medium">{a.summary}</p>
                  <p className="text-xs text-[#647068]">
                    {a.user?.name ?? "Sistem"} · {formatDateTimeID(a.createdAt)}
                  </p>
                </div>
              </div>
              <Badge variant="secondary">{a.action}</Badge>
            </div>
          ))}
        </Card>
      </TabsContent>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Catatan" : "Tulis Catatan Bersama"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Judul Catatan *</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kategori</Label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {Object.entries(NOTE_CATS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Isi Catatan *</Label>
              <Textarea
                required
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
              />
              Sematkan catatan ini di atas
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={saving}>
                Simpan Catatan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
