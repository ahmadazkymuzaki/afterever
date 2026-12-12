"use client";

import { useState } from "react";
import { Edit2, Gem, Plus, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { formatIDR } from "@/lib/utils";

export interface RingDTO {
  id: string;
  ownerLabel: string;
  material: string;
  metalType: string;
  designName: string | null;
  ringSize: string | null;
  engravingText: string | null;
  vendorName: string | null;
  estimatedPrice: number;
  actualPrice: number;
  purchaseStatus: string;
  deliveryStatus: string;
  photoUrl: string | null;
  notes: string | null;
}

export function RingsClient({ initialRings }: { initialRings: RingDTO[] }) {
  const [rings, setRings] = useState<RingDTO[]>(initialRings);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RingDTO | null>(null);

  const [ownerLabel, setOwnerLabel] = useState("COUPLE");
  const [material, setMaterial] = useState("");
  const [metalType, setMetalType] = useState("");
  const [designName, setDesignName] = useState("");
  const [ringSize, setRingSize] = useState("");
  const [engravingText, setEngravingText] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [actualPrice, setActualPrice] = useState("0");
  const [purchaseStatus, setPurchaseStatus] = useState("PLANNED");
  const [deliveryStatus, setDeliveryStatus] = useState("NOT_ORDERED");
  const [photoUrl, setPhotoUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<RingDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  function openNew() {
    setEditing(null);
    setOwnerLabel("COUPLE");
    setMaterial("");
    setMetalType("");
    setDesignName("");
    setRingSize("");
    setEngravingText("");
    setVendorName("");
    setEstimatedPrice("");
    setActualPrice("0");
    setPurchaseStatus("PLANNED");
    setDeliveryStatus("NOT_ORDERED");
    setPhotoUrl("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(r: RingDTO) {
    setEditing(r);
    setOwnerLabel(r.ownerLabel);
    setMaterial(r.material);
    setMetalType(r.metalType);
    setDesignName(r.designName ?? "");
    setRingSize(r.ringSize ?? "");
    setEngravingText(r.engravingText ?? "");
    setVendorName(r.vendorName ?? "");
    setEstimatedPrice(String(r.estimatedPrice));
    setActualPrice(String(r.actualPrice));
    setPurchaseStatus(r.purchaseStatus);
    setDeliveryStatus(r.deliveryStatus);
    setPhotoUrl(r.photoUrl ?? "");
    setNotes(r.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/rings/${editing.id}` : "/api/rings",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ownerLabel,
            material,
            metalType,
            designName: designName || null,
            ringSize: ringSize || null,
            engravingText: engravingText || null,
            vendorName: vendorName || null,
            estimatedPrice: Number(estimatedPrice) || 0,
            actualPrice: Number(actualPrice) || 0,
            purchaseStatus,
            deliveryStatus,
            photoUrl: photoUrl || null,
            notes: notes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setRings((prev) =>
          prev.map((r) => (r.id === editing.id ? data.ring : r))
        );
        toast.success("Data cincin diperbarui.");
      } else {
        setRings((prev) => [data.ring, ...prev]);
        toast.success("Cincin nikah ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/rings/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setRings((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success("Cincin dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Data Cincin
        </Button>
      </div>

      {rings.length === 0 ? (
        <EmptyState
          icon={Gem}
          title="Belum Ada Catatan Cincin Nikah"
          description="Catat material logam, ukuran jari, teks ukiran (engraving), vendor perhiasan, dan status produksi."
          action={<Button onClick={openNew}>Tambah Cincin Pertama</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rings.map((r) => (
            <Card key={r.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between">
                <Badge variant="gold">{r.ownerLabel}</Badge>
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEdit(r)}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setDeleteTarget(r)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </div>

              {r.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={r.photoUrl}
                  alt={r.designName ?? r.material}
                  className="h-36 w-full rounded-xl object-cover border border-[#EFEAE2]"
                />
              )}

              <div>
                <h3 className="text-base font-semibold">
                  {r.designName || r.material}
                </h3>
                <p className="text-xs text-[#647068]">
                  {r.material} · {r.metalType}
                </p>
              </div>

              <div className="rounded-xl bg-[#FAF8F5] p-3 text-xs space-y-1">
                <p>Ukuran Jari: {r.ringSize || "-"}</p>
                <p>Ukiran Nama: {r.engravingText || "-"}</p>
                <p>Vendor: {r.vendorName || "-"}</p>
                <p>Estimasi: {formatIDR(r.estimatedPrice)}</p>
                <p>
                  Aktual: <strong>{formatIDR(r.actualPrice)}</strong>
                </p>
              </div>

              <div className="flex gap-1.5">
                <Badge variant={r.purchaseStatus === "PAID" ? "success" : "warning"}>
                  {r.purchaseStatus}
                </Badge>
                <Badge variant="secondary">{r.deliveryStatus}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Cincin Nikah" : "Tambah Cincin Nikah"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Pemilik</Label>
                <Select
                  value={ownerLabel}
                  onChange={(e) => setOwnerLabel(e.target.value)}
                >
                  <option value="COUPLE">Sepasang (Berdua)</option>
                  <option value="PARTNER_1">Mempelai 1</option>
                  <option value="PARTNER_2">Mempelai 2</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Nama Desain</Label>
                <Input
                  value={designName}
                  onChange={(e) => setDesignName(e.target.value)}
                  placeholder="Solitaire / Eternity"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Material *</Label>
                <Input
                  required
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  placeholder="Emas Putih 18K & Berlian"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jenis Logam *</Label>
                <Input
                  required
                  value={metalType}
                  onChange={(e) => setMetalType(e.target.value)}
                  placeholder="White Gold / Palladium / Platinum"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ukuran Cincin</Label>
                <Input
                  value={ringSize}
                  onChange={(e) => setRingSize(e.target.value)}
                  placeholder="Pria 17 / Wanita 12"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Teks Ukiran (Engraving)</Label>
                <Input
                  value={engravingText}
                  onChange={(e) => setEngravingText(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Vendor Perhiasan</Label>
                <Input
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Estimasi Biaya (IDR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status Pembelian</Label>
                <Select
                  value={purchaseStatus}
                  onChange={(e) => setPurchaseStatus(e.target.value)}
                >
                  <option value="PLANNED">Direncanakan</option>
                  <option value="ORDERED">Dipesan</option>
                  <option value="PAID">Lunas</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status Pengiriman</Label>
                <Select
                  value={deliveryStatus}
                  onChange={(e) => setDeliveryStatus(e.target.value)}
                >
                  <option value="NOT_ORDERED">Belum Dipesan</option>
                  <option value="IN_PRODUCTION">Proses Pembuatan</option>
                  <option value="READY">Siap Diambil</option>
                  <option value="DELIVERED">Sudah Diterima</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Foto Referensi Desain</Label>
              <FileUploadField
                module="RING"
                value={photoUrl}
                onChange={setPhotoUrl}
                label="Unggah Foto Cincin"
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
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Data Cincin?"
        description="Catatan cincin nikah ini akan dihapus."
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
