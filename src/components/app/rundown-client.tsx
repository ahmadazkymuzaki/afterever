"use client";

import { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { Clock, Edit2, FileText, MapPin, Plus, Printer, Sparkles, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface RundownDTO {
  id: string;
  segment: string;
  title: string;
  startTime: string;
  endTime: string;
  location: string | null;
  description: string | null;
  responsiblePerson: string | null;
  vendorContact: string | null;
  status: string;
}

const SEGMENTS: Record<string, string> = {
  PREPARATION: "Persiapan",
  AKAD: "Akad Nikah",
  TRADITIONAL: "Prosesi Adat",
  RECEPTION: "Resepsi",
  FAMILY: "Keluarga",
};

export function RundownClient({
  initialItems,
  coupleLabel,
}: {
  initialItems: RundownDTO[];
  coupleLabel: string;
}) {
  const [items, setItems] = useState<RundownDTO[]>(initialItems);
  const [filterSeg, setFilterSeg] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RundownDTO | null>(null);
  const [segment, setSegment] = useState("AKAD");
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("09:00");
  const [location, setLocation] = useState("");
  const [responsiblePerson, setResponsiblePerson] = useState("");
  const [vendorContact, setVendorContact] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("PLANNED");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const list =
      filterSeg === "ALL"
        ? items
        : items.filter((i) => i.segment === filterSeg);
    return [...list].sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [items, filterSeg]);

  function openNew() {
    setEditing(null);
    setSegment("AKAD");
    setTitle("");
    setStartTime("08:00");
    setEndTime("09:00");
    setLocation("");
    setResponsiblePerson("");
    setVendorContact("");
    setDescription("");
    setStatus("PLANNED");
    setModalOpen(true);
  }

  function openEdit(item: RundownDTO) {
    setEditing(item);
    setSegment(item.segment);
    setTitle(item.title);
    setStartTime(item.startTime);
    setEndTime(item.endTime);
    setLocation(item.location ?? "");
    setResponsiblePerson(item.responsiblePerson ?? "");
    setVendorContact(item.vendorContact ?? "");
    setDescription(item.description ?? "");
    setStatus(item.status);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/rundown/${editing.id}` : "/api/rundown",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            segment,
            title,
            startTime,
            endTime,
            location: location || null,
            responsiblePerson: responsiblePerson || null,
            vendorContact: vendorContact || null,
            description: description || null,
            status,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setItems((prev) =>
          prev.map((i) => (i.id === editing.id ? data.item : i))
        );
        toast.success("Rundown diperbarui.");
      } else {
        setItems((prev) => [...prev, data.item]);
        toast.success("Sesi rundown ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/rundown/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== id));
      toast.success("Sesi dihapus.");
    }
  }

  async function loadTemplate() {
    const res = await fetch("/api/rundown/template", { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      if (data.createdCount > 0) {
        setItems((prev) => [...prev, ...data.items]);
        toast.success(`${data.createdCount} sesi template ditambahkan.`);
      } else {
        toast.info("Template rundown sudah dimuat sebelumnya.");
      }
    }
  }

  function exportPdf() {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Rundown Hari-H — ${coupleLabel}`, 14, 18);
    let y = 30;
    doc.setFontSize(9);
    for (const item of filtered) {
      doc.text(
        `${item.startTime} - ${item.endTime} WIB | [${SEGMENTS[item.segment] ?? item.segment}] ${item.title}`,
        14,
        y
      );
      y += 5;
      if (item.location || item.responsiblePerson) {
        doc.text(
          `   Lokasi: ${item.location || "-"} | PIC: ${item.responsiblePerson || "-"}`,
          14,
          y
        );
        y += 6;
      }
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
    }
    doc.save(`rundown-hari-h.pdf`);
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={loadTemplate}>
            <Sparkles className="h-4 w-4" />
            Muat Template Akad &amp; Resepsi
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Cetak
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf}>
            <FileText className="h-4 w-4" />
            Ekspor PDF
          </Button>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Sesi
        </Button>
      </div>

      <div className="no-print flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setFilterSeg("ALL")}
          className={cn(
            "rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer",
            filterSeg === "ALL"
              ? "bg-[#5C7C67] text-white"
              : "border border-[#E8DFD3] bg-white text-[#647068]"
          )}
        >
          Semua Sesi
        </button>
        {Object.entries(SEGMENTS).map(([k, v]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterSeg(k)}
            className={cn(
              "rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer",
              filterSeg === k
                ? "bg-[#5C7C67] text-white"
                : "border border-[#E8DFD3] bg-white text-[#647068]"
            )}
          >
            {v}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="Rundown Hari-H Belum Tersusun"
          description="Muat template Akad & Resepsi atau susun jadwal acara per menit beserta PIC dan kontak vendor."
          action={<Button onClick={openNew}>Tambah Sesi Pertama</Button>}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <Card key={item.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="rounded-xl bg-[#EBF1EC] px-3 py-2 text-center text-xs font-semibold text-[#476251] shrink-0">
                    <p>{item.startTime}</p>
                    <p className="text-[10px] opacity-75">s/d</p>
                    <p>{item.endTime}</p>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">
                        {SEGMENTS[item.segment] ?? item.segment}
                      </Badge>
                      <Badge
                        variant={
                          item.status === "DONE"
                            ? "success"
                            : item.status === "ONGOING"
                              ? "warning"
                              : "outline"
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-[#1F2421]">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="mt-0.5 text-xs text-[#647068]">
                        {item.description}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-[#647068]">
                      {item.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#5C7C67]" />
                          {item.location}
                        </span>
                      )}
                      {item.responsiblePerson && (
                        <span>PIC: {item.responsiblePerson}</span>
                      )}
                      {item.vendorContact && (
                        <span>Kontak: {item.vendorContact}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="no-print flex items-center gap-1 self-end sm:self-center">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEdit(item)}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Sesi Rundown" : "Tambah Sesi Rundown"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nama Kegiatan *</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Segmen Acara</Label>
                <Select
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                >
                  {Object.entries(SEGMENTS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="PLANNED">Terjadwal</option>
                  <option value="ONGOING">Berlangsung</option>
                  <option value="DONE">Selesai</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Waktu Mulai (WIB)</Label>
                <Input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Waktu Selesai (WIB)</Label>
                <Input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Lokasi</Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Penanggung Jawab (PIC)</Label>
                <Input
                  value={responsiblePerson}
                  onChange={(e) => setResponsiblePerson(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Kontak Vendor / Tim</Label>
              <Input
                value={vendorContact}
                onChange={(e) => setVendorContact(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Deskripsi &amp; Checklist Sesi</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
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
                Simpan Sesi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
