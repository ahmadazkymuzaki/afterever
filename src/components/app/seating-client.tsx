"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { GripVertical, Plus, Search, Table2, Trash2, UserMinus, Users } from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface SeatingGuestDTO {
  id: string;
  name: string;
  category: string;
  rsvpStatus: string;
  invitedCount: number;
  attendingCount: number;
}

export interface SeatingAssignmentDTO {
  id: string;
  tableId: string;
  guestId: string;
  seatCount: number;
  guest: SeatingGuestDTO;
}

export interface SeatingTableDTO {
  id: string;
  eventType: string;
  name: string;
  shape: string;
  capacity: number;
  assignments: SeatingAssignmentDTO[];
}

function DraggableGuest({
  guest,
  tables,
  onQuickAssign,
}: {
  guest: SeatingGuestDTO;
  tables: SeatingTableDTO[];
  onQuickAssign: (tableId: string, guestId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: guest.id });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;
  const seats =
    guest.rsvpStatus === "ATTENDING" && guest.attendingCount > 0
      ? guest.attendingCount
      : guest.invitedCount;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-xl border border-[#EFEAE2] bg-white p-2.5 text-xs transition-shadow",
        isDragging && "z-50 shadow-lg ring-2 ring-[#5C7C67]"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div
          {...listeners}
          {...attributes}
          className="flex items-center gap-2 min-w-0 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#9AA39C]" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#1F2421]">{guest.name}</p>
            <p className="text-[11px] text-[#647068]">
              {seats} kursi · {guest.rsvpStatus}
            </p>
          </div>
        </div>

        {tables.length > 0 && (
          <Select
            value=""
            onChange={(e) => {
              if (e.target.value) onQuickAssign(e.target.value, guest.id);
            }}
            className="h-7 w-28 text-[11px]"
          >
            <option value="">+ Meja</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        )}
      </div>
    </div>
  );
}

function DroppableTable({
  table,
  onDeleteTable,
  onUnassign,
}: {
  table: SeatingTableDTO;
  onDeleteTable: (id: string) => void;
  onUnassign: (assignmentId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: table.id });
  const used = table.assignments.reduce((s, a) => s + a.seatCount, 0);
  const remaining = Math.max(0, table.capacity - used);
  const pct = Math.min(100, Math.round((used / table.capacity) * 100));

  return (
    <Card
      ref={setNodeRef}
      className={cn(
        "p-4 transition-all",
        isOver && "border-[#5C7C67] ring-2 ring-[#5C7C67]/30 bg-[#EBF1EC]/40",
        table.shape === "ROUND" && "rounded-3xl"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#1F2421]">{table.name}</h3>
            <Badge variant={table.shape === "VIP" ? "gold" : "secondary"}>
              {table.shape}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-[#647068]">
            Terisi {used} / {table.capacity} kursi · Sisa {remaining}
          </p>
        </div>
        <Button
          size="icon"
          variant="ghost"
          onClick={() => onDeleteTable(table.id)}
        >
          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
        </Button>
      </div>

      <Progress value={pct} className="mt-2.5" />

      <div className="mt-3 space-y-1.5 min-h-[72px]">
        {table.assignments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#DFD5C7] py-4 text-center text-[11px] text-[#8B948D]">
            Tarik tamu ke meja ini
          </p>
        ) : (
          table.assignments.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-lg bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
            >
              <span className="truncate font-medium">
                {a.guest.name} ({a.seatCount})
              </span>
              <button
                type="button"
                onClick={() => onUnassign(a.id)}
                className="text-[#647068] hover:text-rose-600 cursor-pointer"
                title="Keluarkan dari meja"
              >
                <UserMinus className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

export function SeatingClient({
  initialTables,
  guests,
}: {
  initialTables: SeatingTableDTO[];
  guests: SeatingGuestDTO[];
}) {
  const [tables, setTables] = useState<SeatingTableDTO[]>(initialTables);
  const [layout, setLayout] = useState<"RECEPTION" | "AKAD" | "OTHER">("RECEPTION");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [tableName, setTableName] = useState("");
  const [tableShape, setTableShape] = useState<"ROUND" | "RECTANGLE" | "VIP">("ROUND");
  const [tableCapacity, setTableCapacity] = useState("8");
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const layoutTables = useMemo(
    () => tables.filter((t) => t.eventType === layout),
    [tables, layout]
  );

  const assignedGuestIds = useMemo(() => {
    const ids = new Set<string>();
    for (const t of layoutTables) {
      for (const a of t.assignments) ids.add(a.guestId);
    }
    return ids;
  }, [layoutTables]);

  const unassignedGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter(
      (g) =>
        !assignedGuestIds.has(g.id) &&
        (!q || g.name.toLowerCase().includes(q))
    );
  }, [guests, assignedGuestIds, search]);

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/seating/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: layout,
          name: tableName,
          shape: tableShape,
          capacity: Number(tableCapacity) || 8,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTables((prev) => [...prev, data.table]);
      setTableName("");
      setModalOpen(false);
      toast.success("Meja ditambahkan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat meja.");
    } finally {
      setSaving(false);
    }
  }

  async function assignGuest(tableId: string, guestId: string) {
    try {
      const res = await fetch("/api/seating/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableId, guestId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? { ...t, assignments: [...t.assignments, data.assignment] }
            : t
        )
      );
      toast.success("Tamu ditempatkan di meja.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menempatkan tamu.");
    }
  }

  async function unassignGuest(assignmentId: string) {
    const res = await fetch(`/api/seating/assignments/${assignmentId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTables((prev) =>
        prev.map((t) => ({
          ...t,
          assignments: t.assignments.filter((a) => a.id !== assignmentId),
        }))
      );
    }
  }

  async function deleteTable(tableId: string) {
    const res = await fetch(`/api/seating/tables/${tableId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTables((prev) => prev.filter((t) => t.id !== tableId));
      toast.success("Meja dihapus.");
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    void assignGuest(String(over.id), String(active.id));
  }

  const totalCapacity = layoutTables.reduce((s, t) => s + t.capacity, 0);
  const totalUsed = layoutTables.reduce(
    (s, t) => s + t.assignments.reduce((as, a) => as + a.seatCount, 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#F3EFEA] p-1">
          {[
            { id: "RECEPTION", label: "Layout Resepsi" },
            { id: "AKAD", label: "Layout Akad" },
            { id: "OTHER", label: "Acara Lain" },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLayout(l.id as typeof layout)}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer",
                layout === l.id ? "bg-white shadow-xs" : "text-[#647068]"
              )}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <Badge>
            <Users className="h-3.5 w-3.5" />
            Kursi Terpakai: {totalUsed} / {totalCapacity}
          </Badge>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Tambah Meja
          </Button>
        </div>
      </div>

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Unassigned Guests */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Tamu Belum Ditempatkan ({unassignedGuests.length})
              </h3>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
              <Input
                placeholder="Cari tamu..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {unassignedGuests.map((g) => (
                <DraggableGuest
                  key={g.id}
                  guest={g}
                  tables={layoutTables}
                  onQuickAssign={assignGuest}
                />
              ))}
            </div>
          </Card>

          {/* Visual Floor Plan */}
          <div className="lg:col-span-2">
            {layoutTables.length === 0 ? (
              <Card className="p-10 text-center">
                <Table2 className="mx-auto h-8 w-8 text-[#5C7C67]" />
                <p className="mt-2 text-sm font-medium">
                  Belum ada meja untuk layout ini
                </p>
                <Button
                  size="sm"
                  className="mt-4"
                  onClick={() => setModalOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  Buat Meja Pertama
                </Button>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {layoutTables.map((t) => (
                  <DroppableTable
                    key={t.id}
                    table={t}
                    onDeleteTable={deleteTable}
                    onUnassign={unassignGuest}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </DndContext>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>Tambah Meja Baru ({layout})</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTable} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama / Nomor Meja *</Label>
              <Input
                required
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                placeholder="Contoh: Meja VIP 2"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Bentuk Meja</Label>
                <Select
                  value={tableShape}
                  onChange={(e) =>
                    setTableShape(e.target.value as typeof tableShape)
                  }
                >
                  <option value="ROUND">Bundar (Round)</option>
                  <option value="RECTANGLE">Persegi Panjang</option>
                  <option value="VIP">VIP Table</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Kapasitas Kursi</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={tableCapacity}
                  onChange={(e) => setTableCapacity(e.target.value)}
                />
              </div>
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
                Simpan Meja
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
