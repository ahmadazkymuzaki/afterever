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
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit2,
  Kanban,
  List,
  Plus,
  Search,
  Sparkles,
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
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateID } from "@/lib/utils";

export interface TaskCategoryDTO {
  id: string;
  name: string;
  slug: string;
}

export interface TaskDTO {
  id: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  category: TaskCategoryDTO | null;
  priority: string;
  status: string;
  dueDate: string | null;
  assignedLabel: string | null;
  notes: string | null;
}

const PRIORITY_BADGE: Record<
  string,
  { label: string; variant: "secondary" | "default" | "warning" | "danger" }
> = {
  LOW: { label: "Rendah", variant: "secondary" },
  MEDIUM: { label: "Sedang", variant: "default" },
  HIGH: { label: "Tinggi", variant: "warning" },
  URGENT: { label: "Mendesak", variant: "danger" },
};

const COLUMNS = [
  { id: "TODO", title: "Belum Dikerjakan" },
  { id: "IN_PROGRESS", title: "Sedang Berjalan" },
  { id: "DONE", title: "Selesai" },
] as const;

function KanbanCard({
  task,
  partner1Name,
  partner2Name,
  onEdit,
  onMove,
}: {
  task: TaskDTO;
  partner1Name: string;
  partner2Name: string;
  onEdit: (task: TaskDTO) => void;
  onMove: (taskId: string, status: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: task.id });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;
  const prio = PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.MEDIUM;

  const ownerLabel =
    task.assignedLabel === "PARTNER_1"
      ? partner1Name
      : task.assignedLabel === "PARTNER_2"
        ? partner2Name
        : "Berdua";

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-2xl border border-[#E8DFD3] bg-white p-3.5 shadow-xs transition-shadow",
        isDragging && "opacity-75 shadow-lg ring-2 ring-[#5C7C67]/40"
      )}
    >
      <div
        {...listeners}
        {...attributes}
        className="cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-[#1F2421]">{task.title}</p>
          <Badge variant={prio.variant}>{prio.label}</Badge>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#647068]">
          {task.category && <span>{task.category.name}</span>}
          {task.dueDate && <span>· {formatDateID(task.dueDate, "d MMM")}</span>}
          <span>· {ownerLabel}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#EFEAE2] pt-2">
        <div className="flex gap-1">
          {COLUMNS.filter((c) => c.id !== task.status).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onMove(task.id, c.id)}
              className="rounded-lg bg-[#F3EFEA] px-2 py-1 text-[10px] font-medium text-[#476251] hover:bg-[#EBF1EC] cursor-pointer"
            >
              → {c.id === "TODO" ? "Todo" : c.id === "IN_PROGRESS" ? "Proses" : "Selesai"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onEdit(task)}
          className="rounded-lg p-1 text-[#647068] hover:bg-[#F3EFEA] cursor-pointer"
        >
          <Edit2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function KanbanColumn({
  id,
  title,
  tasks,
  partner1Name,
  partner2Name,
  onEdit,
  onMove,
}: {
  id: string;
  title: string;
  tasks: TaskDTO[];
  partner1Name: string;
  partner2Name: string;
  onEdit: (task: TaskDTO) => void;
  onMove: (taskId: string, status: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-[340px] flex-col rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-3 transition-colors",
        isOver && "border-[#5C7C67] bg-[#EBF1EC]/50"
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1F2421]">
          {title}
        </h3>
        <Badge variant="secondary">{tasks.length}</Badge>
      </div>
      <div className="space-y-2.5">
        {tasks.map((task) => (
          <KanbanCard
            key={task.id}
            task={task}
            partner1Name={partner1Name}
            partner2Name={partner2Name}
            onEdit={onEdit}
            onMove={onMove}
          />
        ))}
      </div>
    </div>
  );
}

export function ChecklistClient({
  initialTasks,
  initialCategories,
  partner1Name,
  partner2Name,
}: {
  initialTasks: TaskDTO[];
  initialCategories: TaskCategoryDTO[];
  partner1Name: string;
  partner2Name: string;
}) {
  const [tasks, setTasks] = useState<TaskDTO[]>(initialTasks);
  const [categories, setCategories] = useState<TaskCategoryDTO[]>(initialCategories);

  const [view, setView] = useState<"LIST" | "KANBAN" | "CALENDAR">("LIST");
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterPriority, setFilterPriority] = useState("ALL");

  const [calendarMonth, setCalendarMonth] = useState(new Date());

  // Task Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDTO | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [status, setStatus] = useState("TODO");
  const [dueDate, setDueDate] = useState("");
  const [assignedLabel, setAssignedLabel] = useState("BOTH");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<TaskDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [generating, setGenerating] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (q && !t.title.toLowerCase().includes(q) && !(t.notes ?? "").toLowerCase().includes(q)) {
        return false;
      }
      if (filterCat !== "ALL" && t.categoryId !== filterCat) return false;
      if (filterStatus !== "ALL" && t.status !== filterStatus) return false;
      if (filterPriority !== "ALL" && t.priority !== filterPriority) return false;
      return true;
    });
  }, [tasks, search, filterCat, filterStatus, filterPriority]);

  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => t.status === "DONE").length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  function openCreateModal() {
    setEditingTask(null);
    setTitle("");
    setDescription("");
    setCategoryId(categories[0]?.id ?? "");
    setPriority("MEDIUM");
    setStatus("TODO");
    setDueDate("");
    setAssignedLabel("BOTH");
    setNotes("");
    setModalOpen(true);
  }

  function openEditModal(task: TaskDTO) {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description ?? "");
    setCategoryId(task.categoryId ?? "");
    setPriority(task.priority);
    setStatus(task.status);
    setDueDate(task.dueDate ? task.dueDate.slice(0, 10) : "");
    setAssignedLabel(task.assignedLabel ?? "BOTH");
    setNotes(task.notes ?? "");
    setModalOpen(true);
  }

  async function handleSaveTask(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title,
        description: description || null,
        categoryId: categoryId || null,
        priority,
        status,
        dueDate: dueDate || null,
        assignedLabel,
        notes: notes || null,
      };

      const res = await fetch(
        editingTask ? `/api/tasks/${editingTask.id}` : "/api/tasks",
        {
          method: editingTask ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan tugas.");

      if (editingTask) {
        setTasks((prev) =>
          prev.map((t) => (t.id === editingTask.id ? data.task : t))
        );
        toast.success("Tugas diperbarui.");
      } else {
        setTasks((prev) => [...prev, data.task]);
        toast.success("Tugas baru ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan tugas.");
    } finally {
      setSaving(false);
    }
  }

  async function updateTaskStatus(taskId: string, nextStatus: string) {
    const prevTasks = tasks;
    setTasks((curr) =>
      curr.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui status.");
      setTasks((curr) => curr.map((t) => (t.id === taskId ? data.task : t)));
    } catch (err) {
      setTasks(prevTasks);
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui status.");
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const targetStatus = String(over.id);
    const task = tasks.find((t) => t.id === active.id);
    if (task && task.status !== targetStatus) {
      void updateTaskStatus(task.id, targetStatus);
    }
  }

  async function handleDeleteTask() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/tasks/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus tugas.");
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      toast.success("Tugas dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus tugas.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    setCreatingCat(true);
    try {
      const res = await fetch("/api/tasks/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat kategori.");
      setCategories((prev) => [...prev, data.category]);
      setNewCatName("");
      setCatModalOpen(false);
      toast.success("Kategori baru ditambahkan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat kategori.");
    } finally {
      setCreatingCat(false);
    }
  }

  async function handleGenerateRecommended() {
    setGenerating(true);
    try {
      const res = await fetch("/api/tasks/generate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal generate tugas.");
      if (data.createdCount > 0) {
        setTasks((prev) => [...prev, ...data.tasks]);
        toast.success(`${data.createdCount} tugas rekomendasi ditambahkan.`);
      } else {
        toast.info("Semua tugas rekomendasi sudah ada di checklist Anda.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memproses.");
    } finally {
      setGenerating(false);
    }
  }

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(calendarMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(calendarMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [calendarMonth]);

  return (
    <div className="space-y-6">
      {/* Progress Card */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Progres Checklist Pernikahan
            </p>
            <p className="mt-1 text-xl font-semibold text-[#1F2421]">
              {doneCount} dari {totalCount} Tugas Selesai ({progressPct}%)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={generating}
              onClick={handleGenerateRecommended}
            >
              <Sparkles className="h-4 w-4" />
              Tugas Rekomendasi
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCatModalOpen(true)}
            >
              + Kategori
            </Button>
            <Button type="button" size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Tambah Tugas
            </Button>
          </div>
        </div>
        <Progress value={progressPct} className="mt-4" />
      </Card>

      {/* Toolbar: Search, Filters & View Switcher */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
              <Input
                placeholder="Cari tugas atau catatan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="ALL">Semua Status</option>
              <option value="TODO">Belum Dikerjakan</option>
              <option value="IN_PROGRESS">Sedang Berjalan</option>
              <option value="DONE">Selesai</option>
            </Select>
            <Select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
            >
              <option value="ALL">Semua Prioritas</option>
              <option value="URGENT">Mendesak</option>
              <option value="HIGH">Tinggi</option>
              <option value="MEDIUM">Sedang</option>
              <option value="LOW">Rendah</option>
            </Select>
          </div>

          <div className="inline-flex rounded-xl bg-[#F3EFEA] p-1 self-start">
            {[
              { id: "LIST", label: "Daftar", icon: List },
              { id: "KANBAN", label: "Kanban", icon: Kanban },
              { id: "CALENDAR", label: "Kalender", icon: CalendarIcon },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setView(v.id as typeof view)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer",
                    view === v.id
                      ? "bg-white text-[#1F2421] shadow-xs"
                      : "text-[#647068] hover:text-[#1F2421]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Views */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Tidak ada tugas yang cocok"
          description="Coba ubah filter pencarian atau tambahkan tugas persiapan pernikahan baru."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Tambah Tugas Pertama
            </Button>
          }
        />
      ) : view === "LIST" ? (
        <Card className="divide-y divide-[#EFEAE2]">
          {filteredTasks.map((task) => {
            const isDone = task.status === "DONE";
            const prio = PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.MEDIUM;
            const ownerLabel =
              task.assignedLabel === "PARTNER_1"
                ? partner1Name
                : task.assignedLabel === "PARTNER_2"
                  ? partner2Name
                  : "Berdua";

            return (
              <div
                key={task.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateTaskStatus(task.id, isDone ? "TODO" : "DONE")
                    }
                    className="mt-0.5 shrink-0 text-[#5C7C67] cursor-pointer"
                    aria-label="Toggle selesai"
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <Circle className="h-5 w-5 text-[#B8AE9F]" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "text-sm font-medium",
                        isDone && "line-through text-[#8B948D]"
                      )}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#647068]">
                      {task.category && (
                        <span className="rounded-md bg-[#F3EFEA] px-2 py-0.5 text-[11px]">
                          {task.category.name}
                        </span>
                      )}
                      <span>PIC: {ownerLabel}</span>
                      {task.dueDate && (
                        <span>· Tenggat: {formatDateID(task.dueDate)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Badge variant={prio.variant}>{prio.label}</Badge>
                  <Select
                    value={task.status}
                    onChange={(e) => updateTaskStatus(task.id, e.target.value)}
                    className="h-8 w-36 text-xs"
                  >
                    <option value="TODO">Belum</option>
                    <option value="IN_PROGRESS">Berjalan</option>
                    <option value="DONE">Selesai</option>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditModal(task)}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(task)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            );
          })}
        </Card>
      ) : view === "KANBAN" ? (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="grid gap-4 md:grid-cols-3">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                title={col.title}
                tasks={filteredTasks.filter((t) => t.status === col.id)}
                partner1Name={partner1Name}
                partner2Name={partner2Name}
                onEdit={openEditModal}
                onMove={updateTaskStatus}
              />
            ))}
          </div>
        </DndContext>
      ) : (
        <Card className="p-4">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold">
              {format(calendarMonth, "MMMM yyyy", { locale: idLocale })}
            </h3>
            <div className="flex gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCalendarMonth((m) => subMonths(m, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCalendarMonth(new Date())}
              >
                Bulan Ini
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCalendarMonth((m) => addMonths(m, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#647068] mb-1.5">
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthDays.map((day) => {
              const dayTasks = filteredTasks.filter(
                (t) => t.dueDate && isSameDay(new Date(t.dueDate), day)
              );
              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "min-h-[92px] rounded-xl border border-[#EFEAE2] p-1.5 text-left",
                    isSameMonth(day, calendarMonth)
                      ? "bg-white"
                      : "bg-[#FAF8F5]/60 text-[#9AA39C]"
                  )}
                >
                  <p className="text-[11px] font-semibold">
                    {format(day, "d")}
                  </p>
                  <div className="mt-1 space-y-1">
                    {dayTasks.slice(0, 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openEditModal(t)}
                        className={cn(
                          "block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[10px] font-medium cursor-pointer",
                          t.status === "DONE"
                            ? "bg-emerald-50 text-emerald-700 line-through"
                            : "bg-[#EBF1EC] text-[#476251]"
                        )}
                      >
                        {t.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Create/Edit Task Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editingTask ? "Edit Tugas" : "Tambah Tugas Checklist"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTask} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Judul Tugas *</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Survei vendor dekorasi pelaminan"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">Tanpa Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Penanggung Jawab</Label>
                <Select
                  value={assignedLabel}
                  onChange={(e) => setAssignedLabel(e.target.value)}
                >
                  <option value="BOTH">Berdua</option>
                  <option value="PARTNER_1">{partner1Name}</option>
                  <option value="PARTNER_2">{partner2Name}</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Prioritas</Label>
                <Select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="LOW">Rendah</option>
                  <option value="MEDIUM">Sedang</option>
                  <option value="HIGH">Tinggi</option>
                  <option value="URGENT">Mendesak</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="TODO">Belum Dikerjakan</option>
                  <option value="IN_PROGRESS">Sedang Berjalan</option>
                  <option value="DONE">Selesai</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Tenggat Waktu</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Deskripsi / Catatan</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detail lokasi, kontak, atau hal yang perlu disiapkan..."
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
                Simpan Tugas
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Category Dialog */}
      <Dialog open={catModalOpen} onOpenChange={setCatModalOpen}>
        <DialogContent onClose={() => setCatModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>Tambah Kategori Checklist</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Kategori Baru</Label>
              <Input
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Contoh: Siraman & Pengajian"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={creatingCat}>
                Tambah Kategori
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Tugas?"
        description={`Tugas "${deleteTarget?.title ?? ""}" akan dihapus permanen dari checklist.`}
        isLoading={deleting}
        onConfirm={handleDeleteTask}
      />
    </div>
  );
}
