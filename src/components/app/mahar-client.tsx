"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Edit2, Gem, Plus, Trash2, Wallet } from "lucide-react";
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
import { FileUploadField } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatDateID, formatIDR } from "@/lib/utils";

export interface MaharItemDTO {
  id: string;
  name: string;
  category: string;
  description: string | null;
  cashAmount: number | null;
  goldWeightGrams: number | null;
  estimatedPrice: number;
  actualPrice: number;
  purchaseDate: string | null;
  purchaseStatus: string;
  preparationStatus: string;
  photoUrl: string | null;
  syncToBudget: boolean;
  notes: string | null;
}

const MAHAR_CATEGORIES: Record<string, string> = {
  CASH: "Uang Tunai",
  GOLD: "Logam Mulia / Emas",
  JEWELRY: "Perhiasan",
  RELIGIOUS: "Kitab / Perlengkapan Agama",
  PRAYER: "Seperangkat Alat Sholat",
  CUSTOM: "Mahar Kustom",
};

export function MaharClient({ initialItems }: { initialItems: MaharItemDTO[] }) {
  const [items, setItems] = useState<MaharItemDTO[]>(initialItems);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaharItemDTO | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("GOLD");
  const [description, setDescription] = useState("");
  const [cashAmount, setCashAmount] = useState("");
  const [goldWeightGrams, setGoldWeightGrams] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [actualPrice, setActualPrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [purchaseStatus, setPurchaseStatus] = useState<"PLANNED" | "PURCHASED">("PLANNED");
  const [preparationStatus, setPreparationStatus] = useState<
    "NOT_STARTED" | "IN_PROGRESS" | "READY"
  >("NOT_STARTED");
  const [photoUrl, setPhotoUrl] = useState("");
  const [syncToBudget, setSyncToBudget] = useState(true);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MaharItemDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const summary = useMemo(() => {
    const totalEstimated = items.reduce((s, i) => s + i.estimatedPrice, 0);
    const totalActual = items.reduce((s, i) => s + i.actualPrice, 0);
    const totalGold = items.reduce((s, i) => s + (i.goldWeightGrams ?? 0), 0);
    const purchasedCount = items.filter((i) => i.purchaseStatus === "PURCHASED").length;
    const readyCount = items.filter((i) => i.preparationStatus === "READY").length;
    const purchasePct =
      items.length > 0 ? Math.round((purchasedCount / items.length) * 100) : 0;
    const readyPct =
      items.length > 0 ? Math.round((readyCount / items.length) * 100) : 0;
    return {
      totalEstimated,
      totalActual,
      totalGold,
      purchasedCount,
      readyCount,
      purchasePct,
      readyPct,
    };
  }, [items]);

  function openNew() {
    setEditing(null);
    setName("");
    setCategory("GOLD");
    setDescription("");
    setCashAmount("");
    setGoldWeightGrams("");
    setEstimatedPrice("");
    setActualPrice("0");
    setPurchaseDate("");
    setPurchaseStatus("PLANNED");
    setPreparationStatus("NOT_STARTED");
    setPhotoUrl("");
    setSyncToBudget(true);
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(item: MaharItemDTO) {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setDescription(item.description ?? "");
    setCashAmount(item.cashAmount ? String(item.cashAmount) : "");
    setGoldWeightGrams(item.goldWeightGrams ? String(item.goldWeightGrams) : "");
    setEstimatedPrice(String(item.estimatedPrice));
    setActualPrice(String(item.actualPrice));
    setPurchaseDate(item.purchaseDate ? item.purchaseDate.slice(0, 10) : "");
    setPurchaseStatus(item.purchaseStatus as "PLANNED" | "PURCHASED");
    setPreparationStatus(
      item.preparationStatus as "NOT_STARTED" | "IN_PROGRESS" | "READY"
    );
    setPhotoUrl(item.photoUrl ?? "");
    setSyncToBudget(item.syncToBudget);
    setNotes(item.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/mahar/${editing.id}` : "/api/mahar",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            category,
            description: description || null,
            cashAmount: cashAmount ? Number(cashAmount) : null,
            goldWeightGrams: goldWeightGrams ? Number(goldWeightGrams) : null,
            estimatedPrice: Number(estimatedPrice) || 0,
            actualPrice: Number(actualPrice) || 0,
            purchaseDate: purchaseDate || null,
            purchaseStatus,
            preparationStatus,
            photoUrl: photoUrl || null,
            syncToBudget,
            notes: notes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setItems((prev) => prev.map((i) => (i.id === editing.id ? data.item : i)));
        toast.success("Item mahar diperbarui.");
      } else {
        setItems((prev) => [data.item, ...prev]);
        toast.success("Item mahar ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan mahar.");
    } finally {
      setSaving(false);
    }
  }

  async function quickToggle(item: MaharItemDTO, field: "purchaseStatus" | "preparationStatus") {
    const nextPayload =
      field === "purchaseStatus"
        ? {
            purchaseStatus:
              item.purchaseStatus === "PURCHASED" ? "PLANNED" : "PURCHASED",
          }
        : {
            preparationStatus:
              item.preparationStatus === "READY" ? "IN_PROGRESS" : "READY",
          };
    const res = await fetch(`/api/mahar/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nextPayload),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((i) => (i.id === item.id ? data.item : i)));
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/mahar/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      toast.success("Item mahar dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus mahar.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Item Mahar
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Estimasi Mahar"
          value={formatIDR(summary.totalEstimated)}
          hint={`${items.length} item tercatat`}
          icon={Gem}
          accent="gold"
        />
        <StatCard
          label="Total Biaya Aktual"
          value={formatIDR(summary.totalActual)}
          hint={`${summary.purchasedCount} dari ${items.length} dibeli`}
          icon={Wallet}
          accent="sage"
        />
        <StatCard
          label="Total Emas / Logam Mulia"
          value={`${summary.totalGold} gram`}
          hint="Akumulasi berat emas mahar"
          icon={Gem}
          accent="gold"
        />
        <StatCard
          label="Kesiapan Mahar"
          value={`${summary.readyPct}% Siap`}
          hint={`${summary.readyCount} item siap akad`}
          icon={CheckCircle2}
          accent="sage"
        />
      </div>

      <Card className="p-5 grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex justify-between text-xs font-medium">
            <span>Progres Pembelian Mahar</span>
            <span>{summary.purchasePct}%</span>
          </div>
          <Progress value={summary.purchasePct} />
        </div>
        <div>
          <div className="mb-1.5 flex justify-between text-xs font-medium">
            <span>Progres Persiapan &amp; Hias Mahar</span>
            <span>{summary.readyPct}%</span>
          </div>
          <Progress value={summary.readyPct} />
        </div>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={Gem}
          title="Belum Ada Daftar Mahar"
          description="Tambahkan rencana mahar seperti logam mulia, uang tunai, perhiasan, atau seperangkat alat sholat."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Tambah Mahar Pertama
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="gold">
                    {MAHAR_CATEGORIES[item.category] ?? item.category}
                  </Badge>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEdit(item)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>

                {item.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.photoUrl}
                    alt={item.name}
                    className="mt-3 h-36 w-full rounded-xl object-cover border border-[#EFEAE2]"
                  />
                )}

                <h3 className="mt-3 text-base font-semibold text-[#1F2421]">
                  {item.name}
                </h3>
                {item.description && (
                  <p className="mt-1 text-xs text-[#647068]">{item.description}</p>
                )}

                <div className="mt-3 space-y-1 rounded-xl bg-[#FAF8F5] p-3 text-xs">
                  {item.goldWeightGrams ? (
                    <p>
                      Berat Emas: <strong>{item.goldWeightGrams} gram</strong>
                    </p>
                  ) : null}
                  {item.cashAmount ? (
                    <p>
                      Nominal Tunai: <strong>{formatIDR(item.cashAmount)}</strong>
                    </p>
                  ) : null}
                  <p>Estimasi: {formatIDR(item.estimatedPrice)}</p>
                  <p>
                    Aktual: <strong>{formatIDR(item.actualPrice)}</strong>
                  </p>
                  {item.purchaseDate && (
                    <p>Tanggal Beli: {formatDateID(item.purchaseDate)}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE2] pt-3">
                <button
                  type="button"
                  onClick={() => quickToggle(item, "purchaseStatus")}
                  className="cursor-pointer"
                >
                  <Badge
                    variant={
                      item.purchaseStatus === "PURCHASED" ? "success" : "secondary"
                    }
                  >
                    {item.purchaseStatus === "PURCHASED" ? "Sudah Dibeli" : "Direncanakan"}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => quickToggle(item, "preparationStatus")}
                  className="cursor-pointer"
                >
                  <Badge
                    variant={
                      item.preparationStatus === "READY"
                        ? "success"
                        : item.preparationStatus === "IN_PROGRESS"
                          ? "warning"
                          : "secondary"
                    }
                  >
                    {item.preparationStatus === "READY"
                      ? "Siap Akad"
                      : item.preparationStatus === "IN_PROGRESS"
                        ? "Diproses"
                        : "Belum Mulai"}
                  </Badge>
                </button>
                {item.syncToBudget && (
                  <Badge variant="outline">Sinkron Budget</Badge>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Item Mahar" : "Tambah Item Mahar"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nama Mahar *</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Logam Mulia Antam 15 Gram"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {Object.entries(MAHAR_CATEGORIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Berat Emas (gram, opsional)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={goldWeightGrams}
                  onChange={(e) => setGoldWeightGrams(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nominal Uang Tunai (IDR, opsional)</Label>
                <Input
                  type="number"
                  min={0}
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal Pembelian</Label>
                <Input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Harga Estimasi (IDR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Harga Aktual (IDR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={actualPrice}
                  onChange={(e) => setActualPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status Pembelian</Label>
                <Select
                  value={purchaseStatus}
                  onChange={(e) =>
                    setPurchaseStatus(e.target.value as "PLANNED" | "PURCHASED")
                  }
                >
                  <option value="PLANNED">Direncanakan</option>
                  <option value="PURCHASED">Sudah Dibeli</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status Persiapan</Label>
                <Select
                  value={preparationStatus}
                  onChange={(e) =>
                    setPreparationStatus(
                      e.target.value as "NOT_STARTED" | "IN_PROGRESS" | "READY"
                    )
                  }
                >
                  <option value="NOT_STARTED">Belum Dimulai</option>
                  <option value="IN_PROGRESS">Dalam Proses / Hias</option>
                  <option value="READY">Siap Akad</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Foto Referensi Mahar</Label>
              <FileUploadField
                module="MAHAR"
                value={photoUrl}
                onChange={setPhotoUrl}
                label="Unggah Foto Referensi"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-3">
              <div>
                <p className="text-sm font-medium">Catat Otomatis ke Budget</p>
                <p className="text-xs text-[#647068]">
                  Sinkronkan ke kategori Mahar saat status Sudah Dibeli.
                </p>
              </div>
              <Switch checked={syncToBudget} onCheckedChange={setSyncToBudget} />
            </div>

            <div className="space-y-1.5">
              <Label>Catatan</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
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
                Simpan Mahar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Item Mahar?"
        description="Item mahar dan transaksi budget terkait (jika disinkronkan) akan ikut dihapus."
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
