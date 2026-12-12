"use client";

import { useMemo, useState } from "react";
import { Calendar, Edit2, Plus, Shirt, Trash2 } from "lucide-react";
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
import { formatDateTimeID, formatIDR } from "@/lib/utils";

export interface OutfitScheduleDTO {
  id: string;
  title: string;
  scheduledAt: string;
  location: string | null;
}

export interface OutfitDTO {
  id: string;
  personRole: string;
  wearerName: string | null;
  attireStyle: string;
  name: string;
  size: string | null;
  tailorName: string | null;
  tailorPhone: string | null;
  estimatedPrice: number;
  actualPrice: number;
  paymentStatus: string;
  deliveryStatus: string;
  photoUrl: string | null;
  notes: string | null;
  schedules: OutfitScheduleDTO[];
}

const ROLE_LABELS: Record<string, string> = {
  BRIDE: "Mempelai Wanita",
  GROOM: "Mempelai Pria",
  FAMILY: "Keluarga Inti",
  BRIDESMAID: "Bridesmaid",
  GROOMSMAN: "Groomsman",
};

export function OutfitsClient({ initialOutfits }: { initialOutfits: OutfitDTO[] }) {
  const [outfits, setOutfits] = useState<OutfitDTO[]>(initialOutfits);
  const [filterRole, setFilterRole] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OutfitDTO | null>(null);
  const [personRole, setPersonRole] = useState("BRIDE");
  const [wearerName, setWearerName] = useState("");
  const [attireStyle, setAttireStyle] = useState("TRADITIONAL");
  const [name, setName] = useState("");
  const [size, setSize] = useState("");
  const [tailorName, setTailorName] = useState("");
  const [tailorPhone, setTailorPhone] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [actualPrice, setActualPrice] = useState("0");
  const [paymentStatus, setPaymentStatus] = useState("UNPAID");
  const [deliveryStatus, setDeliveryStatus] = useState("DESIGNING");
  const [photoUrl, setPhotoUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Fitting schedule modal
  const [fitOutfitId, setFitOutfitId] = useState<string | null>(null);
  const [fitTitle, setFitTitle] = useState("Fitting Busana");
  const [fitDate, setFitDate] = useState("");
  const [fitLocation, setFitLocation] = useState("");
  const [addingFit, setAddingFit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<OutfitDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    if (filterRole === "ALL") return outfits;
    return outfits.filter((o) => o.personRole === filterRole);
  }, [outfits, filterRole]);

  function openNew() {
    setEditing(null);
    setPersonRole("BRIDE");
    setWearerName("");
    setAttireStyle("TRADITIONAL");
    setName("");
    setSize("");
    setTailorName("");
    setTailorPhone("");
    setEstimatedPrice("");
    setActualPrice("0");
    setPaymentStatus("UNPAID");
    setDeliveryStatus("DESIGNING");
    setPhotoUrl("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(o: OutfitDTO) {
    setEditing(o);
    setPersonRole(o.personRole);
    setWearerName(o.wearerName ?? "");
    setAttireStyle(o.attireStyle);
    setName(o.name);
    setSize(o.size ?? "");
    setTailorName(o.tailorName ?? "");
    setTailorPhone(o.tailorPhone ?? "");
    setEstimatedPrice(String(o.estimatedPrice));
    setActualPrice(String(o.actualPrice));
    setPaymentStatus(o.paymentStatus);
    setDeliveryStatus(o.deliveryStatus);
    setPhotoUrl(o.photoUrl ?? "");
    setNotes(o.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/outfits/${editing.id}` : "/api/outfits",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            personRole,
            wearerName: wearerName || null,
            attireStyle,
            name,
            size: size || null,
            tailorName: tailorName || null,
            tailorPhone: tailorPhone || null,
            estimatedPrice: Number(estimatedPrice) || 0,
            actualPrice: Number(actualPrice) || 0,
            paymentStatus,
            deliveryStatus,
            photoUrl: photoUrl || null,
            notes: notes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setOutfits((prev) =>
          prev.map((o) => (o.id === editing.id ? data.outfit : o))
        );
        toast.success("Data busana diperbarui.");
      } else {
        setOutfits((prev) => [data.outfit, ...prev]);
        toast.success("Busana ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddFitting(e: React.FormEvent) {
    e.preventDefault();
    if (!fitOutfitId) return;
    setAddingFit(true);
    try {
      const res = await fetch(`/api/outfits/${fitOutfitId}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: fitTitle,
          scheduledAt: new Date(fitDate).toISOString(),
          location: fitLocation || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOutfits((prev) =>
        prev.map((o) =>
          o.id === fitOutfitId
            ? { ...o, schedules: [...o.schedules, data.schedule] }
            : o
        )
      );
      setFitOutfitId(null);
      setFitDate("");
      setFitLocation("");
      toast.success("Jadwal fitting ditambahkan.");
    } catch {
      toast.error("Gagal menambah jadwal fitting.");
    } finally {
      setAddingFit(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/outfits/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setOutfits((prev) => prev.filter((o) => o.id !== deleteTarget.id));
      toast.success("Busana dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="w-48"
        >
          <option value="ALL">Semua Peran</option>
          {Object.entries(ROLE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Busana
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title="Belum Ada Daftar Busana"
          description="Catat busana akad/resepsi pengantin, orang tua, bridesmaid, groomsman beserta ukuran dan jadwal fitting."
          action={<Button onClick={openNew}>Tambah Busana Pertama</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((o) => (
            <Card key={o.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge>{ROLE_LABELS[o.personRole] ?? o.personRole}</Badge>
                    <Badge variant="secondary">{o.attireStyle}</Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEdit(o)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteTarget(o)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  </div>
                </div>

                {o.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={o.photoUrl}
                    alt={o.name}
                    className="mt-3 h-36 w-full rounded-xl object-cover border border-[#EFEAE2]"
                  />
                )}

                <h3 className="mt-3 text-base font-semibold">{o.name}</h3>
                <p className="text-xs text-[#647068]">
                  {o.wearerName ? `${o.wearerName} · ` : ""}
                  Ukuran: {o.size || "-"}
                  {o.tailorName ? ` · Penjahit: ${o.tailorName}` : ""}
                </p>

                <div className="mt-3 rounded-xl bg-[#FAF8F5] p-3 text-xs space-y-1">
                  <p>Estimasi: {formatIDR(o.estimatedPrice)}</p>
                  <p>
                    Aktual: <strong>{formatIDR(o.actualPrice)}</strong>
                  </p>
                  <div className="flex gap-1.5 pt-1">
                    <Badge variant={o.paymentStatus === "PAID" ? "success" : "warning"}>
                      {o.paymentStatus}
                    </Badge>
                    <Badge variant="outline">{o.deliveryStatus}</Badge>
                  </div>
                </div>

                {o.schedules.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {o.schedules.map((s) => (
                      <p key={s.id} className="text-[11px] text-[#476251]">
                        📅 {s.title}: {formatDateTimeID(s.scheduledAt)}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="mt-4 w-full"
                onClick={() => setFitOutfitId(o.id)}
              >
                <Calendar className="h-3.5 w-3.5" />
                + Jadwal Fitting
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Busana" : "Tambah Busana"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nama Busana *</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Kebaya Akad Ivory"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Peran</Label>
                <Select
                  value={personRole}
                  onChange={(e) => setPersonRole(e.target.value)}
                >
                  {Object.entries(ROLE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Gaya Busana</Label>
                <Select
                  value={attireStyle}
                  onChange={(e) => setAttireStyle(e.target.value)}
                >
                  <option value="TRADITIONAL">Adat / Tradisional</option>
                  <option value="MODERN">Modern</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Nama Pemakai</Label>
                <Input
                  value={wearerName}
                  onChange={(e) => setWearerName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ukuran Baju</Label>
                <Input
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="S / M / L / XL / Custom"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Desainer / Penjahit</Label>
                <Input
                  value={tailorName}
                  onChange={(e) => setTailorName(e.target.value)}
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
                <Label>Status Pembayaran</Label>
                <Select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                >
                  <option value="UNPAID">Belum Bayar</option>
                  <option value="DP">Sudah DP</option>
                  <option value="PAID">Lunas</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status Pengerjaan</Label>
                <Select
                  value={deliveryStatus}
                  onChange={(e) => setDeliveryStatus(e.target.value)}
                >
                  <option value="DESIGNING">Desain / Jahit</option>
                  <option value="FITTING">Fitting</option>
                  <option value="READY">Siap Pakai</option>
                  <option value="DELIVERED">Sudah Diambil</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Foto Referensi</Label>
              <FileUploadField
                module="OUTFIT"
                value={photoUrl}
                onChange={setPhotoUrl}
                label="Unggah Foto Busana"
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

      <Dialog
        open={Boolean(fitOutfitId)}
        onOpenChange={(open) => !open && setFitOutfitId(null)}
      >
        <DialogContent onClose={() => setFitOutfitId(null)}>
          <DialogHeader>
            <DialogTitle>Tambah Jadwal Fitting</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddFitting} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Judul Fitting</Label>
              <Input
                required
                value={fitTitle}
                onChange={(e) => setFitTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tanggal &amp; Jam Fitting</Label>
              <Input
                type="datetime-local"
                required
                value={fitDate}
                onChange={(e) => setFitDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Lokasi Butik / Penjahit</Label>
              <Input
                value={fitLocation}
                onChange={(e) => setFitLocation(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFitOutfitId(null)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={addingFit}>
                Simpan Jadwal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Busana?"
        description="Item busana beserta jadwal fittingnya akan dihapus."
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
