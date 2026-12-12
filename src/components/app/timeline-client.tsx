"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Edit2,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { cn, formatDateID, formatIDR } from "@/lib/utils";

export interface TimelineEventItem {
  id: string;
  source: "EVENT" | "TASK" | "PAYMENT";
  title: string;
  date: string;
  eventType: string;
  location: string | null;
  status: string;
  description: string | null;
  assignedTo: string | null;
}

const EVENT_TYPE_LABEL: Record<string, string> = {
  MILESTONE: "Milestone",
  TASK_DEADLINE: "Deadline Tugas",
  VENDOR_MEETING: "Meeting Vendor",
  PAYMENT_DEADLINE: "Jatuh Tempo Bayar",
  FAMILY_MEETING: "Rapat Keluarga",
  FITTING: "Fitting Busana",
  REHEARSAL: "Gladi Resik",
  CUSTOM: "Agenda Lain",
};

export function TimelineClient({
  initialEvents,
  taskDeadlines,
  paymentDeadlines,
}: {
  initialEvents: {
    id: string;
    title: string;
    description: string | null;
    eventType: string;
    startAt: string;
    location: string | null;
    assignedTo: string | null;
    status: string;
  }[];
  taskDeadlines: { id: string; title: string; dueDate: string; status: string }[];
  paymentDeadlines: {
    id: string;
    title: string;
    dueDate: string;
    amount: number;
    status: string;
  }[];
}) {
  const [events, setEvents] = useState(initialEvents);
  const [filter, setFilter] = useState<"ALL" | "EVENT" | "TASK" | "PAYMENT">("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("MILESTONE");
  const [startAt, setStartAt] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const combined = useMemo(() => {
    const list: TimelineEventItem[] = [
      ...events.map((e) => ({
        id: e.id,
        source: "EVENT" as const,
        title: e.title,
        date: e.startAt,
        eventType: e.eventType,
        location: e.location,
        status: e.status,
        description: e.description,
        assignedTo: e.assignedTo,
      })),
      ...taskDeadlines.map((t) => ({
        id: `task-${t.id}`,
        source: "TASK" as const,
        title: `Deadline: ${t.title}`,
        date: t.dueDate,
        eventType: "TASK_DEADLINE",
        location: null,
        status: t.status,
        description: null,
        assignedTo: null,
      })),
      ...paymentDeadlines.map((p) => ({
        id: `pay-${p.id}`,
        source: "PAYMENT" as const,
        title: `Jatuh Tempo: ${p.title} (${formatIDR(p.amount)})`,
        date: p.dueDate,
        eventType: "PAYMENT_DEADLINE",
        location: null,
        status: p.status,
        description: null,
        assignedTo: null,
      })),
    ];

    return list
      .filter((item) => (filter === "ALL" ? true : item.source === filter))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [events, taskDeadlines, paymentDeadlines, filter]);

  function openNew() {
    setEditingId(null);
    setTitle("");
    setEventType("MILESTONE");
    setStartAt(new Date().toISOString().slice(0, 10));
    setLocation("");
    setDescription("");
    setModalOpen(true);
  }

  function openEdit(item: TimelineEventItem) {
    const raw = events.find((e) => e.id === item.id);
    if (!raw) return;
    setEditingId(raw.id);
    setTitle(raw.title);
    setEventType(raw.eventType);
    setStartAt(raw.startAt.slice(0, 10));
    setLocation(raw.location ?? "");
    setDescription(raw.description ?? "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/events/${editingId}` : "/api/events",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            eventType,
            startAt: new Date(startAt).toISOString(),
            allDay: true,
            location: location || null,
            description: description || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan milestone.");
      if (editingId) {
        setEvents((prev) =>
          prev.map((ev) => (ev.id === editingId ? data.event : ev))
        );
        toast.success("Milestone diperbarui.");
      } else {
        setEvents((prev) => [...prev, data.event]);
        toast.success("Milestone ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleComplete(id: string, currentStatus: string) {
    const nextStatus = currentStatus === "COMPLETED" ? "SCHEDULED" : "COMPLETED";
    const res = await fetch(`/api/events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setEvents((prev) => prev.map((e) => (e.id === id ? data.event : e)));
    }
  }

  async function confirmDelete() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/events/${deleteId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setEvents((prev) => prev.filter((e) => e.id !== deleteId));
      toast.success("Agenda dihapus.");
      setDeleteId(null);
    } catch {
      toast.error("Gagal menghapus agenda.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ALL", label: "Semua Timeline" },
            { id: "EVENT", label: "Milestone & Agenda" },
            { id: "TASK", label: "Deadline Tugas" },
            { id: "PAYMENT", label: "Jatuh Tempo Vendor" },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id as typeof filter)}
              className={cn(
                "rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors",
                filter === chip.id
                  ? "bg-[#5C7C67] text-white"
                  : "bg-white border border-[#E8DFD3] text-[#647068] hover:text-[#1F2421]"
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Milestone / Agenda
        </Button>
      </div>

      {combined.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Timeline Masih Kosong"
          description="Tambahkan milestone persiapan pernikahan atau tenggat pertemuan vendor."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Tambah Milestone
            </Button>
          }
        />
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E8DFD3]">
          {combined.map((item) => {
            const isDone =
              item.status === "COMPLETED" ||
              item.status === "DONE" ||
              item.status === "PAID";
            return (
              <div key={item.id} className="relative">
                <span
                  className={cn(
                    "absolute -left-6 top-5 h-3.5 w-3.5 rounded-full border-2 border-white",
                    isDone ? "bg-emerald-600" : "bg-[#5C7C67]"
                  )}
                />
                <Card className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            item.source === "PAYMENT"
                              ? "gold"
                              : item.source === "TASK"
                                ? "secondary"
                                : "default"
                          }
                        >
                          {EVENT_TYPE_LABEL[item.eventType] ?? item.eventType}
                        </Badge>
                        <span className="text-xs font-medium text-[#647068]">
                          {formatDateID(item.date)}
                        </span>
                      </div>
                      <h3
                        className={cn(
                          "mt-1.5 text-base font-semibold text-[#1F2421]",
                          isDone && "line-through text-[#8B948D]"
                        )}
                      >
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="mt-1 text-xs text-[#647068]">
                          {item.description}
                        </p>
                      )}
                      {item.location && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-[#647068]">
                          <MapPin className="h-3.5 w-3.5 text-[#5C7C67]" />
                          {item.location}
                        </p>
                      )}
                    </div>

                    {item.source === "EVENT" && (
                      <div className="flex items-center gap-1.5 self-end sm:self-center">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => toggleComplete(item.id, item.status)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isDone ? "Terjadwal" : "Selesai"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(item)}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteId(item.id)}
                        >
                          <Trash2 className="h-4 w-4 text-rose-600" />
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Milestone" : "Tambah Milestone / Agenda"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Judul *</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Jenis Agenda</Label>
                <Select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                >
                  {Object.entries(EVENT_TYPE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal *</Label>
                <Input
                  type="date"
                  required
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Lokasi (Opsional)</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Deskripsi</Label>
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
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Hapus Agenda?"
        description="Agenda ini akan dihapus dari timeline dan kalender pernikahan."
        isLoading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
