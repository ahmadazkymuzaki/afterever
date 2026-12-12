"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateID } from "@/lib/utils";

export interface CalendarEventDTO {
  id: string;
  title: string;
  description: string | null;
  eventType: string;
  startAt: string;
  allDay: boolean;
  location: string | null;
  assignedTo: string | null;
  status: string;
  notes: string | null;
}

export function CalendarClient({
  initialEvents,
  extraEntries,
  partner1Name,
  partner2Name,
}: {
  initialEvents: CalendarEventDTO[];
  extraEntries: { id: string; title: string; date: string; kind: "TASK" | "PAYMENT" | "FITTING" }[];
  partner1Name: string;
  partner2Name: string;
}) {
  const [events, setEvents] = useState<CalendarEventDTO[]>(initialEvents);
  const [mode, setMode] = useState<"MONTH" | "WEEK">("MONTH");
  const [cursor, setCursor] = useState(new Date());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEventDTO | null>(null);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("VENDOR_MEETING");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [assignedTo, setAssignedTo] = useState("BOTH");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const days = useMemo(() => {
    if (mode === "WEEK") {
      const start = startOfWeek(cursor, { weekStartsOn: 1 });
      const end = endOfWeek(cursor, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end });
    }
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursor, mode]);

  function openCreateForDay(day: Date) {
    setEditing(null);
    setTitle("");
    setEventType("VENDOR_MEETING");
    setStartDate(format(day, "yyyy-MM-dd"));
    setStartTime("10:00");
    setLocation("");
    setAssignedTo("BOTH");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(ev: CalendarEventDTO) {
    setEditing(ev);
    setTitle(ev.title);
    setEventType(ev.eventType);
    const d = new Date(ev.startAt);
    setStartDate(format(d, "yyyy-MM-dd"));
    setStartTime(format(d, "HH:mm"));
    setLocation(ev.location ?? "");
    setAssignedTo(ev.assignedTo ?? "BOTH");
    setNotes(ev.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const iso = new Date(`${startDate}T${startTime || "10:00"}:00`).toISOString();
      const res = await fetch(
        editing ? `/api/events/${editing.id}` : "/api/events",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            eventType,
            startAt: iso,
            location: location || null,
            assignedTo,
            notes: notes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan jadwal.");
      if (editing) {
        setEvents((prev) =>
          prev.map((ev) => (ev.id === editing.id ? data.event : ev))
        );
        toast.success("Jadwal diperbarui.");
      } else {
        setEvents((prev) => [...prev, data.event]);
        toast.success("Agenda ditambahkan ke kalender.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan jadwal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    const res = await fetch(`/api/events/${editing.id}`, { method: "DELETE" });
    if (res.ok) {
      setEvents((prev) => prev.filter((e) => e.id !== editing.id));
      toast.success("Agenda dihapus.");
      setModalOpen(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() =>
                setCursor((d) =>
                  mode === "MONTH" ? subMonths(d, 1) : subWeeks(d, 1)
                )
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h2 className="min-w-[180px] text-center font-display text-2xl font-semibold">
              {format(cursor, "MMMM yyyy", { locale: idLocale })}
            </h2>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() =>
                setCursor((d) =>
                  mode === "MONTH" ? addMonths(d, 1) : addWeeks(d, 1)
                )
              }
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCursor(new Date())}
            >
              Hari Ini
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-[#F3EFEA] p-1">
              <button
                type="button"
                onClick={() => setMode("MONTH")}
                className={cn(
                  "rounded-lg px-3 py-1 text-xs font-medium cursor-pointer",
                  mode === "MONTH" ? "bg-white shadow-xs" : "text-[#647068]"
                )}
              >
                Bulanan
              </button>
              <button
                type="button"
                onClick={() => setMode("WEEK")}
                className={cn(
                  "rounded-lg px-3 py-1 text-xs font-medium cursor-pointer",
                  mode === "WEEK" ? "bg-white shadow-xs" : "text-[#647068]"
                )}
              >
                Mingguan
              </button>
            </div>
            <Button size="sm" onClick={() => openCreateForDay(new Date())}>
              <Plus className="h-4 w-4" />
              Agenda Baru
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#647068] mb-2">
          {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {days.map((day) => {
            const dayEvents = events.filter((e) =>
              isSameDay(new Date(e.startAt), day)
            );
            const dayExtras = extraEntries.filter((ex) =>
              isSameDay(new Date(ex.date), day)
            );
            const isToday = isSameDay(day, new Date());

            return (
              <div
                key={day.toISOString()}
                onClick={() => openCreateForDay(day)}
                className={cn(
                  "cursor-pointer rounded-xl border p-2 transition-colors hover:border-[#5C7C67]",
                  mode === "WEEK" ? "min-h-[200px]" : "min-h-[104px]",
                  isToday
                    ? "border-[#5C7C67] bg-[#EBF1EC]/30"
                    : isSameMonth(day, cursor)
                      ? "border-[#EFEAE2] bg-white"
                      : "border-[#EFEAE2] bg-[#FAF8F5]/60 text-[#9AA39C]"
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "text-xs font-semibold",
                      isToday && "text-[#476251]"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                </div>

                <div
                  className="mt-1.5 space-y-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {dayEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => openEdit(ev)}
                      className="block w-full truncate rounded-md bg-[#5C7C67] px-1.5 py-0.5 text-left text-[10px] font-medium text-white cursor-pointer"
                    >
                      {ev.title}
                    </button>
                  ))}
                  {dayExtras.map((ex) => (
                    <div
                      key={ex.id}
                      className={cn(
                        "truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium",
                        ex.kind === "PAYMENT"
                          ? "bg-[#FAF3E6] text-[#8E6D3B]"
                          : ex.kind === "FITTING"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-[#F3EFEA] text-[#647068]"
                      )}
                    >
                      {ex.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-3 border-t border-[#EFEAE2] pt-3 text-xs text-[#647068]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#5C7C67]" /> Agenda &amp; Milestone
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B08D57]" /> Jatuh Tempo Vendor
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D6CEC2]" /> Tenggat Tugas
          </span>
        </div>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit / Jadwal Ulang Agenda" : "Tambah Agenda Kalender"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Judul Agenda *</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Meeting Vendor Dekorasi"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tipe Agenda</Label>
                <Select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                >
                  <option value="VENDOR_MEETING">Meeting Vendor</option>
                  <option value="FAMILY_MEETING">Pertemuan Keluarga</option>
                  <option value="FITTING">Fitting Busana</option>
                  <option value="PAYMENT_DEADLINE">Jatuh Tempo Pembayaran</option>
                  <option value="REHEARSAL">Gladi Resik</option>
                  <option value="MILESTONE">Milestone</option>
                  <option value="CUSTOM">Lainnya</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Penanggung Jawab</Label>
                <Select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                >
                  <option value="BOTH">Berdua</option>
                  <option value="PARTNER_1">{partner1Name}</option>
                  <option value="PARTNER_2">{partner2Name}</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal</Label>
                <Input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jam (WIB)</Label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Lokasi</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Catatan</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <DialogFooter className="sm:justify-between">
              {editing ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                >
                  <Trash2 className="h-4 w-4" />
                  Hapus
                </Button>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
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
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {events.length > 0 && (
        <Card className="p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#647068]">
            Daftar Agenda Terjadwal ({events.length})
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => openEdit(ev)}
                className="flex items-center justify-between rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-left hover:border-[#5C7C67] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{ev.title}</p>
                  <p className="text-xs text-[#647068]">
                    {formatDateID(ev.startAt)}
                  </p>
                </div>
                <Badge variant="secondary">{ev.eventType}</Badge>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
