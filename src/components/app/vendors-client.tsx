"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Edit2,
  ExternalLink,
  FileText,
  MessageCircle,
  Plus,
  Scale,
  Search,
  Store,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatDateID, formatIDR, normalizeWhatsAppPhone } from "@/lib/utils";

export interface VendorPaymentDTO {
  id: string;
  title: string;
  paymentType: string;
  amount: number;
  dueDate: string | null;
  paidAt: string | null;
  status: string;
  syncToBudget: boolean;
}

export interface VendorContractDTO {
  id: string;
  title: string;
  fileUrl: string;
  uploadedAt: string;
}

export interface VendorDTO {
  id: string;
  name: string;
  category: string;
  contactPerson: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  website: string | null;
  packageDescription: string | null;
  estimatedPrice: number;
  negotiatedPrice: number;
  bookingDate: string | null;
  bookingStatus: string;
  notes: string | null;
  payments: VendorPaymentDTO[];
  contracts: VendorContractDTO[];
}

const VENDOR_CATEGORIES: Record<string, string> = {
  VENUE: "Venue / Gedung",
  CATERING: "Catering",
  DECORATION: "Dekorasi",
  WO: "Wedding Organizer",
  PHOTOGRAPHY: "Fotografi",
  VIDEOGRAPHY: "Videografi",
  MUA: "Makeup Artist",
  ATTIRE: "Busana Pengantin",
  ENTERTAINMENT: "Hiburan / Musik",
  MC: "MC / Pembawa Acara",
  SOUVENIR: "Souvenir",
  INVITATION: "Cetak Undangan",
  TRANSPORTATION: "Transportasi",
  OTHER: "Lainnya",
};

const BOOKING_STATUS: Record<
  string,
  { label: string; variant: "secondary" | "default" | "warning" | "success" | "danger" }
> = {
  RESEARCHING: { label: "Riset", variant: "secondary" },
  CONTACTED: { label: "Dihubungi", variant: "default" },
  SHORTLISTED: { label: "Kandidat", variant: "warning" },
  BOOKED: { label: "Terbooking", variant: "success" },
  COMPLETED: { label: "Selesai", variant: "success" },
  CANCELLED: { label: "Batal", variant: "danger" },
};

export function VendorsClient({ initialVendors }: { initialVendors: VendorDTO[] }) {
  const [vendors, setVendors] = useState<VendorDTO[]>(initialVendors);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Add/Edit vendor modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VendorDTO | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("VENUE");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [packageDescription, setPackageDescription] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [negotiatedPrice, setNegotiatedPrice] = useState("");
  const [bookingStatus, setBookingStatus] = useState("RESEARCHING");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Detail modal
  const [detailVendorId, setDetailVendorId] = useState<string | null>(null);
  const detailVendor = useMemo(
    () => vendors.find((v) => v.id === detailVendorId) ?? null,
    [vendors, detailVendorId]
  );

  // Payment form inside detail modal
  const [payTitle, setPayTitle] = useState("");
  const [payType, setPayType] = useState<"DP" | "INSTALLMENT" | "FINAL">("DP");
  const [payAmount, setPayAmount] = useState("");
  const [payDueDate, setPayDueDate] = useState("");
  const [payStatus, setPayStatus] = useState<"PENDING" | "PAID">("PAID");
  const [paySync, setPaySync] = useState(true);
  const [addingPayment, setAddingPayment] = useState(false);

  // Contract form inside detail modal
  const [contractTitle, setContractTitle] = useState("");
  const [contractUrl, setContractUrl] = useState("");
  const [addingContract, setAddingContract] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<VendorDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      if (
        q &&
        !v.name.toLowerCase().includes(q) &&
        !(v.contactPerson ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterCat !== "ALL" && v.category !== filterCat) return false;
      if (filterStatus !== "ALL" && v.bookingStatus !== filterStatus) return false;
      return true;
    });
  }, [vendors, search, filterCat, filterStatus]);

  const stats = useMemo(() => {
    const booked = vendors.filter(
      (v) => v.bookingStatus === "BOOKED" || v.bookingStatus === "COMPLETED"
    );
    const totalDeal = booked.reduce(
      (s, v) => s + (v.negotiatedPrice > 0 ? v.negotiatedPrice : v.estimatedPrice),
      0
    );
    const totalPaid = vendors.reduce(
      (s, v) =>
        s +
        v.payments
          .filter((p) => p.status === "PAID")
          .reduce((ps, p) => ps + p.amount, 0),
      0
    );
    const totalPending = vendors.reduce(
      (s, v) =>
        s +
        v.payments
          .filter((p) => p.status !== "PAID")
          .reduce((ps, p) => ps + p.amount, 0),
      0
    );
    return {
      total: vendors.length,
      bookedCount: booked.length,
      totalDeal,
      totalPaid,
      totalPending,
    };
  }, [vendors]);

  function openNew() {
    setEditing(null);
    setName("");
    setCategory("VENUE");
    setContactPerson("");
    setPhone("");
    setWhatsapp("");
    setAddress("");
    setWebsite("");
    setPackageDescription("");
    setEstimatedPrice("");
    setNegotiatedPrice("");
    setBookingStatus("RESEARCHING");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(v: VendorDTO) {
    setEditing(v);
    setName(v.name);
    setCategory(v.category);
    setContactPerson(v.contactPerson ?? "");
    setPhone(v.phone ?? "");
    setWhatsapp(v.whatsapp ?? "");
    setAddress(v.address ?? "");
    setWebsite(v.website ?? "");
    setPackageDescription(v.packageDescription ?? "");
    setEstimatedPrice(String(v.estimatedPrice));
    setNegotiatedPrice(String(v.negotiatedPrice));
    setBookingStatus(v.bookingStatus);
    setNotes(v.notes ?? "");
    setModalOpen(true);
  }

  async function handleSaveVendor(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/vendors/${editing.id}` : "/api/vendors",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            category,
            contactPerson: contactPerson || null,
            phone: phone || null,
            whatsapp: whatsapp || null,
            address: address || null,
            website: website || null,
            packageDescription: packageDescription || null,
            estimatedPrice: Number(estimatedPrice) || 0,
            negotiatedPrice: Number(negotiatedPrice) || 0,
            bookingStatus,
            notes: notes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setVendors((prev) =>
          prev.map((v) => (v.id === editing.id ? data.vendor : v))
        );
        toast.success("Vendor diperbarui.");
      } else {
        setVendors((prev) => [data.vendor, ...prev]);
        toast.success("Vendor ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan vendor.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!detailVendor) return;
    setAddingPayment(true);
    try {
      const res = await fetch(`/api/vendors/${detailVendor.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: payTitle,
          paymentType: payType,
          amount: Number(payAmount),
          dueDate: payDueDate || null,
          status: payStatus,
          syncToBudget: paySync,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setVendors((prev) =>
        prev.map((v) =>
          v.id === detailVendor.id
            ? { ...v, payments: [...v.payments, data.payment] }
            : v
        )
      );
      setPayTitle("");
      setPayAmount("");
      setPayDueDate("");
      toast.success("Termin pembayaran ditambahkan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah pembayaran.");
    } finally {
      setAddingPayment(false);
    }
  }

  async function markPaymentPaid(vendorId: string, paymentId: string) {
    const res = await fetch(`/api/vendors/payments/${paymentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "PAID" }),
    });
    if (res.ok) {
      const data = await res.json();
      setVendors((prev) =>
        prev.map((v) =>
          v.id === vendorId
            ? {
                ...v,
                payments: v.payments.map((p) =>
                  p.id === paymentId ? data.payment : p
                ),
              }
            : v
        )
      );
      toast.success("Pembayaran ditandai lunas & disinkronkan ke Budget.");
    }
  }

  async function deletePayment(vendorId: string, paymentId: string) {
    const res = await fetch(`/api/vendors/payments/${paymentId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setVendors((prev) =>
        prev.map((v) =>
          v.id === vendorId
            ? { ...v, payments: v.payments.filter((p) => p.id !== paymentId) }
            : v
        )
      );
      toast.success("Termin pembayaran dihapus.");
    }
  }

  async function handleAddContract(e: React.FormEvent) {
    e.preventDefault();
    if (!detailVendor || !contractUrl) {
      toast.error("Unggah file kontrak terlebih dahulu.");
      return;
    }
    setAddingContract(true);
    try {
      const res = await fetch(`/api/vendors/${detailVendor.id}/contracts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: contractTitle, fileUrl: contractUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setVendors((prev) =>
        prev.map((v) =>
          v.id === detailVendor.id
            ? { ...v, contracts: [data.contract, ...v.contracts] }
            : v
        )
      );
      setContractTitle("");
      setContractUrl("");
      toast.success("Kontrak vendor disimpan.");
    } catch {
      toast.error("Gagal menyimpan kontrak.");
    } finally {
      setAddingContract(false);
    }
  }

  async function deleteContract(vendorId: string, contractId: string) {
    const res = await fetch(
      `/api/vendors/${vendorId}/contracts?contractId=${contractId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setVendors((prev) =>
        prev.map((v) =>
          v.id === vendorId
            ? {
                ...v,
                contracts: v.contracts.filter((c) => c.id !== contractId),
              }
            : v
        )
      );
      toast.success("Kontrak dihapus.");
    }
  }

  async function handleDeleteVendor() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/vendors/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setVendors((prev) => prev.filter((v) => v.id !== deleteTarget.id));
      toast.success("Vendor dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus vendor.");
    } finally {
      setDeleting(false);
    }
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 3
          ? [...prev.slice(1), id]
          : [...prev, id]
    );
  }

  const comparedVendors = vendors.filter((v) => compareIds.includes(v.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {compareIds.length >= 2 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCompareOpen(true)}
            >
              <Scale className="h-4 w-4" />
              Bandingkan ({compareIds.length})
            </Button>
          )}
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Vendor Privat
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Vendor"
          value={`${stats.total} Vendor`}
          hint={`${stats.bookedCount} vendor terbooking`}
          icon={Store}
          accent="sage"
        />
        <StatCard
          label="Nilai Kesepakatan"
          value={formatIDR(stats.totalDeal)}
          hint="Total paket vendor terbooking"
          icon={CheckCircle2}
          accent="gold"
        />
        <StatCard
          label="Sudah Dibayar (DP/Lunas)"
          value={formatIDR(stats.totalPaid)}
          hint="Tercatat lunas"
          icon={Wallet}
          accent="sage"
        />
        <StatCard
          label="Sisa Tagihan Terjadwal"
          value={formatIDR(stats.totalPending)}
          hint="Menunggu pembayaran"
          icon={Wallet}
          accent="neutral"
        />
      </div>

      <Card className="p-4">
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
            <Input
              placeholder="Cari nama vendor atau PIC..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
            <option value="ALL">Semua Kategori</option>
            {Object.entries(VENDOR_CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">Semua Status</option>
            {Object.entries(BOOKING_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Store}
          title="Belum Ada Catatan Vendor"
          description="Catat vendor pilihan Anda, bandingkan paket harga, jadwal DP/cicilan, dan unggah kontrak PDF secara privat."
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" />
              Tambah Vendor Pertama
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((v) => {
            const st = BOOKING_STATUS[v.bookingStatus] ?? BOOKING_STATUS.RESEARCHING;
            const paid = v.payments
              .filter((p) => p.status === "PAID")
              .reduce((s, p) => s + p.amount, 0);
            const deal = v.negotiatedPrice > 0 ? v.negotiatedPrice : v.estimatedPrice;
            const wa = normalizeWhatsAppPhone(v.whatsapp || v.phone);
            const isCompared = compareIds.includes(v.id);

            return (
              <Card key={v.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="secondary">
                        {VENDOR_CATEGORIES[v.category] ?? v.category}
                      </Badge>
                      <Badge variant={st.variant}>{st.label}</Badge>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(v)}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setDeleteTarget(v)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>

                  <h3 className="mt-3 text-base font-semibold text-[#1F2421]">
                    {v.name}
                  </h3>
                  {v.contactPerson && (
                    <p className="text-xs text-[#647068]">PIC: {v.contactPerson}</p>
                  )}
                  {v.packageDescription && (
                    <p className="mt-2 line-clamp-2 text-xs text-[#647068]">
                      {v.packageDescription}
                    </p>
                  )}

                  <div className="mt-3 rounded-xl bg-[#FAF8F5] p-3 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span>Harga Paket / Deal:</span>
                      <strong>{formatIDR(deal)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Sudah Dibayar:</span>
                      <span className="font-semibold text-emerald-700">
                        {formatIDR(paid)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sisa:</span>
                      <span>{formatIDR(Math.max(0, deal - paid))}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE2] pt-3">
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDetailVendorId(v.id)}
                    >
                      Pembayaran &amp; Kontrak
                    </Button>
                    {wa && (
                      <a
                        href={`https://wa.me/${wa}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF1EC] text-[#476251] hover:bg-[#D4E2D7]"
                        title="Chat WhatsApp"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCompare(v.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer ${
                      isCompared
                        ? "bg-[#5C7C67] text-white"
                        : "bg-[#F3EFEA] text-[#647068]"
                    }`}
                  >
                    {isCompared ? "✓ Bandingkan" : "+ Bandingkan"}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Vendor Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)} className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Data Vendor" : "Tambah Vendor Privat"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveVendor} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nama Vendor *</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {Object.entries(VENDOR_CATEGORIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Contact Person</Label>
                <Input
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>No. WhatsApp</Label>
                <Input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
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
                <Label>Harga Negosiasi / Deal (IDR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={negotiatedPrice}
                  onChange={(e) => setNegotiatedPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status Booking</Label>
                <Select
                  value={bookingStatus}
                  onChange={(e) => setBookingStatus(e.target.value)}
                >
                  {Object.entries(BOOKING_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Website / Instagram</Label>
                <Input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Deskripsi Paket</Label>
              <Textarea
                value={packageDescription}
                onChange={(e) => setPackageDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Alamat &amp; Catatan Komunikasi</Label>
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
                Simpan Vendor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Vendor Detail Modal (Payments & Contracts) */}
      <Dialog
        open={Boolean(detailVendor)}
        onOpenChange={(open) => !open && setDetailVendorId(null)}
      >
        <DialogContent
          onClose={() => setDetailVendorId(null)}
          className="max-w-2xl"
        >
          {detailVendor && (
            <>
              <DialogHeader>
                <DialogTitle>{detailVendor.name}</DialogTitle>
              </DialogHeader>
              <Tabs defaultValue="payments">
                <TabsList>
                  <TabsTrigger value="payments">
                    Jadwal Pembayaran ({detailVendor.payments.length})
                  </TabsTrigger>
                  <TabsTrigger value="contracts">
                    Kontrak ({detailVendor.contracts.length})
                  </TabsTrigger>
                  <TabsTrigger value="info">Detail Paket</TabsTrigger>
                </TabsList>

                <TabsContent value="payments" className="space-y-4">
                  <div className="space-y-2">
                    {detailVendor.payments.length === 0 ? (
                      <p className="text-sm text-[#647068]">
                        Belum ada jadwal pembayaran DP atau cicilan.
                      </p>
                    ) : (
                      detailVendor.payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#EFEAE2] p-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#1F2421]">
                              {p.title} ({p.paymentType})
                            </p>
                            <p className="text-[#647068]">
                              {formatIDR(p.amount)}
                              {p.dueDate
                                ? ` · Jatuh tempo ${formatDateID(p.dueDate)}`
                                : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={
                                p.status === "PAID" ? "success" : "warning"
                              }
                            >
                              {p.status}
                            </Badge>
                            {p.status !== "PAID" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  markPaymentPaid(detailVendor.id, p.id)
                                }
                              >
                                Tandai Lunas
                              </Button>
                            )}
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() =>
                                deletePayment(detailVendor.id, p.id)
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    onSubmit={handleAddPayment}
                    className="space-y-3 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-4"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
                      Tambah Termin Pembayaran
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <Input
                        required
                        placeholder="Keterangan (mis: DP 30%)"
                        value={payTitle}
                        onChange={(e) => setPayTitle(e.target.value)}
                      />
                      <Input
                        required
                        type="number"
                        min={1}
                        placeholder="Nominal IDR"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                      />
                      <Select
                        value={payType}
                        onChange={(e) =>
                          setPayType(e.target.value as typeof payType)
                        }
                      >
                        <option value="DP">DP</option>
                        <option value="INSTALLMENT">Cicilan / Termin</option>
                        <option value="FINAL">Pelunasan</option>
                      </Select>
                      <Select
                        value={payStatus}
                        onChange={(e) =>
                          setPayStatus(e.target.value as typeof payStatus)
                        }
                      >
                        <option value="PAID">Sudah Dibayar</option>
                        <option value="PENDING">Terjadwal / Belum Bayar</option>
                      </Select>
                      <Input
                        type="date"
                        value={payDueDate}
                        onChange={(e) => setPayDueDate(e.target.value)}
                      />
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs">Sinkron ke Budget</span>
                        <Switch checked={paySync} onCheckedChange={setPaySync} />
                      </div>
                    </div>
                    <Button type="submit" size="sm" isLoading={addingPayment}>
                      Tambah Pembayaran
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="contracts" className="space-y-4">
                  {detailVendor.contracts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-[#EFEAE2] p-3 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-[#5C7C67]" />
                        <span className="font-medium">{c.title}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={c.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#5C7C67] hover:underline"
                        >
                          Buka <ExternalLink className="h-3 w-3" />
                        </a>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteContract(detailVendor.id, c.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </div>
                  ))}

                  <form
                    onSubmit={handleAddContract}
                    className="space-y-3 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-4"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
                      Unggah Kontrak / Invoice Vendor (Privat)
                    </p>
                    <Input
                      required
                      placeholder="Judul kontrak (mis: Surat Perjanjian Catering)"
                      value={contractTitle}
                      onChange={(e) => setContractTitle(e.target.value)}
                    />
                    <FileUploadField
                      module="VENDOR"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      value={contractUrl}
                      onChange={setContractUrl}
                      label="Pilih PDF / Gambar Kontrak"
                    />
                    <Button type="submit" size="sm" isLoading={addingContract}>
                      Simpan Kontrak
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="info" className="space-y-2 text-sm">
                  <p>
                    <strong>Paket:</strong>{" "}
                    {detailVendor.packageDescription || "-"}
                  </p>
                  <p>
                    <strong>Alamat:</strong> {detailVendor.address || "-"}
                  </p>
                  <p>
                    <strong>Website/IG:</strong> {detailVendor.website || "-"}
                  </p>
                  <p>
                    <strong>Catatan:</strong> {detailVendor.notes || "-"}
                  </p>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Compare Modal */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent
          onClose={() => setCompareOpen(false)}
          className="max-w-3xl"
        >
          <DialogHeader>
            <DialogTitle>Perbandingan Paket Vendor</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-3">
            {comparedVendors.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-4 text-xs space-y-2"
              >
                <p className="text-sm font-semibold text-[#1F2421]">{v.name}</p>
                <Badge variant="secondary">
                  {VENDOR_CATEGORIES[v.category] ?? v.category}
                </Badge>
                <p>
                  Estimasi: <strong>{formatIDR(v.estimatedPrice)}</strong>
                </p>
                <p>
                  Negosiasi: <strong>{formatIDR(v.negotiatedPrice)}</strong>
                </p>
                <p className="text-[#647068]">
                  {v.packageDescription || "Belum ada deskripsi paket."}
                </p>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Vendor?"
        description="Data vendor, jadwal pembayaran, dan transaksi terkait akan ikut dihapus."
        isLoading={deleting}
        onConfirm={handleDeleteVendor}
      />
    </div>
  );
}
