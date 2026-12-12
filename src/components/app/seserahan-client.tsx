"use client";

import { useMemo, useState } from "react";
import { buildSafeCsv } from "@/lib/csv";
import {
  CheckCircle2,
  Download,
  Edit2,
  Gift,
  PackageCheck,
  Plus,
  Search,
  Trash2,
  Wallet,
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
import { FileUploadField } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatIDR } from "@/lib/utils";

export interface SeserahanCategoryDTO {
  id: string;
  name: string;
}

export interface SeserahanItemDTO {
  id: string;
  categoryId: string | null;
  category: { id: string; name: string } | null;
  name: string;
  quantity: number;
  unit: string;
  estimatedPrice: number;
  actualPrice: number;
  photoUrl: string | null;
  purchaseStatus: string;
  packagingStatus: string;
  syncToBudget: boolean;
  notes: string | null;
}

export function SeserahanClient({
  initialCategories,
  initialItems,
}: {
  initialCategories: SeserahanCategoryDTO[];
  initialItems: SeserahanItemDTO[];
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [items, setItems] = useState(initialItems);

  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SeserahanItemDTO | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("pcs");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [actualPrice, setActualPrice] = useState("0");
  const [purchaseStatus, setPurchaseStatus] = useState<"PLANNED" | "PURCHASED">("PLANNED");
  const [packagingStatus, setPackagingStatus] = useState<
    "UNPACKAGED" | "IN_PACKAGING" | "PACKAGED"
  >("UNPACKAGED");
  const [photoUrl, setPhotoUrl] = useState("");
  const [syncToBudget, setSyncToBudget] = useState(true);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SeserahanItemDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (q && !i.name.toLowerCase().includes(q)) return false;
      if (filterCat !== "ALL" && i.categoryId !== filterCat) return false;
      if (filterStatus === "MISSING" && i.purchaseStatus === "PURCHASED") return false;
      if (filterStatus === "PURCHASED" && i.purchaseStatus !== "PURCHASED") return false;
      if (filterStatus === "PACKAGED" && i.packagingStatus !== "PACKAGED") return false;
      return true;
    });
  }, [items, search, filterCat, filterStatus]);

  const summary = useMemo(() => {
    const totalEstimated = items.reduce((s, i) => s + i.estimatedPrice, 0);
    const totalActual = items.reduce((s, i) => s + i.actualPrice, 0);
    const purchased = items.filter((i) => i.purchaseStatus === "PURCHASED").length;
    const packaged = items.filter((i) => i.packagingStatus === "PACKAGED").length;
    const missing = items.length - purchased;
    return { totalEstimated, totalActual, purchased, packaged, missing };
  }, [items]);

  function openNew() {
    setEditing(null);
    setName("");
    setCategoryId(categories[0]?.id ?? "");
    setQuantity("1");
    setUnit("pcs");
    setEstimatedPrice("");
    setActualPrice("0");
    setPurchaseStatus("PLANNED");
    setPackagingStatus("UNPACKAGED");
    setPhotoUrl("");
    setSyncToBudget(true);
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(item: SeserahanItemDTO) {
    setEditing(item);
    setName(item.name);
    setCategoryId(item.categoryId ?? "");
    setQuantity(String(item.quantity));
    setUnit(item.unit);
    setEstimatedPrice(String(item.estimatedPrice));
    setActualPrice(String(item.actualPrice));
    setPurchaseStatus(item.purchaseStatus as "PLANNED" | "PURCHASED");
    setPackagingStatus(
      item.packagingStatus as "UNPACKAGED" | "IN_PACKAGING" | "PACKAGED"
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
        editing ? `/api/seserahan/${editing.id}` : "/api/seserahan",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            categoryId: categoryId || null,
            quantity: Number(quantity) || 1,
            unit,
            estimatedPrice: Number(estimatedPrice) || 0,
            actualPrice: Number(actualPrice) || 0,
            purchaseStatus,
            packagingStatus,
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
        toast.success("Item seserahan diperbarui.");
      } else {
        setItems((prev) => [data.item, ...prev]);
        toast.success("Item seserahan ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function quickToggle(
    item: SeserahanItemDTO,
    field: "purchaseStatus" | "packagingStatus"
  ) {
    const payload =
      field === "purchaseStatus"
        ? {
            purchaseStatus:
              item.purchaseStatus === "PURCHASED" ? "PLANNED" : "PURCHASED",
          }
        : {
            packagingStatus:
              item.packagingStatus === "PACKAGED" ? "UNPACKAGED" : "PACKAGED",
          };
    const res = await fetch(`/api/seserahan/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((i) => (i.id === item.id ? data.item : i)));
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingCat(true);
    try {
      const res = await fetch("/api/seserahan/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCategories((prev) => [...prev, data.category]);
      setNewCatName("");
      setCatModalOpen(false);
      toast.success("Kategori seserahan ditambahkan.");
    } catch {
      toast.error("Gagal menambah kategori.");
    } finally {
      setSavingCat(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/seserahan/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      toast.success("Item seserahan dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus item.");
    } finally {
      setDeleting(false);
    }
  }

  function exportCsv() {
    const header = [
      "Nama Item",
      "Kategori",
      "Qty",
      "Satuan",
      "Estimasi (IDR)",
      "Aktual (IDR)",
      "Status Beli",
      "Status Kemas",
    ];
    const rows = items.map((i) => [
      i.name,
      i.category?.name ?? "-",
      i.quantity,
      i.unit,
      i.estimatedPrice,
      i.actualPrice,
      i.purchaseStatus,
      i.packagingStatus,
    ]);
    const csv = buildSafeCsv(header, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daftar-seserahan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setCatModalOpen(true)}>
            + Kategori Seserahan
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Ekspor Daftar CSV
          </Button>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Item Seserahan
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Item Seserahan"
          value={`${items.length} Item`}
          hint={`${summary.missing} item belum dibeli`}
          icon={Gift}
          accent="sage"
        />
        <StatCard
          label="Sudah Dibeli"
          value={`${summary.purchased} / ${items.length}`}
          hint="Checklist belanja"
          icon={CheckCircle2}
          accent="sage"
        />
        <StatCard
          label="Sudah Dikemas (Box)"
          value={`${summary.packaged} / ${items.length}`}
          hint="Siap dibawa saat hari-H"
          icon={PackageCheck}
          accent="gold"
        />
        <StatCard
          label="Total Biaya Aktual"
          value={formatIDR(summary.totalActual)}
          hint={`Estimasi: ${formatIDR(summary.totalEstimated)}`}
          icon={Wallet}
          accent="neutral"
        />
      </div>

      <Card className="p-4">
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
            <Input
              placeholder="Cari item seserahan..."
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
            <option value="MISSING">Belum Dibeli (Kurang)</option>
            <option value="PURCHASED">Sudah Dibeli</option>
            <option value="PACKAGED">Sudah Dikemas</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="Belum Ada Item Seserahan"
          description="Catat daftar barang hantaran per kategori, harga belanja, hingga status pengemasan box."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Tambah Item Pertama
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="secondary">
                    {item.category?.name ?? "Umum"}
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
                    className="mt-3 h-32 w-full rounded-xl object-cover border border-[#EFEAE2]"
                  />
                )}

                <h3 className="mt-3 text-base font-semibold text-[#1F2421]">
                  {item.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#647068]">
                  Jumlah: {item.quantity} {item.unit}
                </p>

                <div className="mt-3 rounded-xl bg-[#FAF8F5] p-3 text-xs space-y-1">
                  <p>Estimasi: {formatIDR(item.estimatedPrice)}</p>
                  <p>
                    Aktual: <strong>{formatIDR(item.actualPrice)}</strong>
                  </p>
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
                      item.purchaseStatus === "PURCHASED" ? "success" : "warning"
                    }
                  >
                    {item.purchaseStatus === "PURCHASED"
                      ? "Sudah Dibeli"
                      : "Belum Dibeli"}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => quickToggle(item, "packagingStatus")}
                  className="cursor-pointer"
                >
                  <Badge
                    variant={
                      item.packagingStatus === "PACKAGED"
                        ? "success"
                        : item.packagingStatus === "IN_PACKAGING"
                          ? "gold"
                          : "secondary"
                    }
                  >
                    {item.packagingStatus === "PACKAGED"
                      ? "Sudah Dikemas"
                      : item.packagingStatus === "IN_PACKAGING"
                        ? "Sedang Dihias"
                        : "Belum Dikemas"}
                  </Badge>
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Item Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Item Seserahan" : "Tambah Item Seserahan"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Item *</Label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Mukena Silk & Sajadah"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-3">
                <Label>Kategori</Label>
                <Select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">Umum</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Jumlah</Label>
                <Input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Satuan</Label>
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Estimasi (IDR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Aktual (IDR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={actualPrice}
                  onChange={(e) => setActualPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status Belanja</Label>
                <Select
                  value={purchaseStatus}
                  onChange={(e) =>
                    setPurchaseStatus(e.target.value as "PLANNED" | "PURCHASED")
                  }
                >
                  <option value="PLANNED">Belum Dibeli</option>
                  <option value="PURCHASED">Sudah Dibeli</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status Kemas</Label>
                <Select
                  value={packagingStatus}
                  onChange={(e) =>
                    setPackagingStatus(
                      e.target.value as "UNPACKAGED" | "IN_PACKAGING" | "PACKAGED"
                    )
                  }
                >
                  <option value="UNPACKAGED">Belum Dikemas</option>
                  <option value="IN_PACKAGING">Sedang Dihias</option>
                  <option value="PACKAGED">Sudah Dikemas</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Foto Referensi</Label>
              <FileUploadField
                module="SESERAHAN"
                value={photoUrl}
                onChange={setPhotoUrl}
                label="Unggah Foto Barang"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-3">
              <div>
                <p className="text-sm font-medium">Sinkron ke Budget Seserahan</p>
                <p className="text-xs text-[#647068]">
                  Otomatis masuk pengeluaran saat status Sudah Dibeli.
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
                Simpan Item
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={catModalOpen} onOpenChange={setCatModalOpen}>
        <DialogContent onClose={() => setCatModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>Tambah Kategori Seserahan</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Kategori</Label>
              <Input
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Contoh: Perlengkapan Tidur"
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
              <Button type="submit" isLoading={savingCat}>
                Tambah
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Item Seserahan?"
        description="Item seserahan dan transaksi budget terkait (jika disinkronkan) akan dihapus."
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
