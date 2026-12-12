"use client";

import { useMemo, useState } from "react";
import QRCode from "qrcode";
import { buildSafeCsv } from "@/lib/csv";
import {
  CheckCircle2,
  Copy,
  Download,
  Edit2,
  Plus,
  QrCode,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Users,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

export interface GuestGroupDTO {
  id: string;
  name: string;
  side: string;
}

export interface GuestDTO {
  id: string;
  groupId: string | null;
  group: GuestGroupDTO | null;
  name: string;
  category: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  invitedCount: number;
  invitationStatus: string;
  rsvpStatus: string;
  attendingCount: number;
  checkedIn: boolean;
  checkedInAt: string | null;
  dietaryRequirements: string | null;
  notes: string | null;
  guestInvitation: {
    token: string;
    qrPayload: string;
    openCount: number;
  } | null;
}

const GUEST_CAT: Record<string, string> = {
  FAMILY: "Keluarga",
  FRIEND: "Sahabat",
  COLLEAGUE: "Rekan Kerja",
  VIP: "VIP",
  NEIGHBOR: "Tetangga",
  OTHER: "Lainnya",
};

const RSVP_BADGE: Record<
  string,
  { label: string; variant: "secondary" | "success" | "danger" | "warning" }
> = {
  PENDING: { label: "Menunggu", variant: "secondary" },
  ATTENDING: { label: "Hadir", variant: "success" },
  NOT_ATTENDING: { label: "Tidak Hadir", variant: "danger" },
  MAYBE: { label: "Mungkin", variant: "warning" },
};

export function GuestsClient({
  initialGuests,
  initialGroups,
  invitationSlug,
  appUrl,
}: {
  initialGuests: GuestDTO[];
  initialGroups: GuestGroupDTO[];
  invitationSlug: string | null;
  appUrl: string;
}) {
  const [guests, setGuests] = useState<GuestDTO[]>(initialGuests);
  const [groups, setGroups] = useState<GuestGroupDTO[]>(initialGroups);

  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("ALL");
  const [filterGroup, setFilterGroup] = useState("ALL");
  const [filterRsvp, setFilterRsvp] = useState("ALL");
  const [filterInv, setFilterInv] = useState("ALL");

  // Add/Edit Guest Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GuestDTO | null>(null);
  const [name, setName] = useState("");
  const [groupId, setGroupId] = useState("");
  const [category, setCategory] = useState("FRIEND");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [invitedCount, setInvitedCount] = useState("1");
  const [rsvpStatus, setRsvpStatus] = useState("PENDING");
  const [attendingCount, setAttendingCount] = useState("0");
  const [dietary, setDietary] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Group Modal
  const [groupModal, setGroupModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupSide, setGroupSide] = useState("SHARED");
  const [savingGroup, setSavingGroup] = useState(false);

  // CSV Import Modal
  const [importModal, setImportModal] = useState(false);
  const [csvText, setCsvText] = useState(
    "name,category,whatsapp,invitedCount,groupName,dietaryRequirements\nAndi Pratama,FRIEND,08123456789,2,Teman Kuliah,\nIbu Dewi,VIP,08129998887,3,Keluarga Besar,Vegetarian"
  );
  const [importing, setImporting] = useState(false);

  // QR Modal
  const [qrGuest, setQrGuest] = useState<GuestDTO | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const [deleteTarget, setDeleteTarget] = useState<GuestDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (
        q &&
        !g.name.toLowerCase().includes(q) &&
        !(g.whatsapp ?? "").includes(q)
      ) {
        return false;
      }
      if (filterCat !== "ALL" && g.category !== filterCat) return false;
      if (filterGroup !== "ALL" && g.groupId !== filterGroup) return false;
      if (filterRsvp !== "ALL" && g.rsvpStatus !== filterRsvp) return false;
      if (filterInv !== "ALL" && g.invitationStatus !== filterInv) return false;
      return true;
    });
  }, [guests, search, filterCat, filterGroup, filterRsvp, filterInv]);

  const stats = useMemo(() => {
    const invitedPeople = guests.reduce((s, g) => s + g.invitedCount, 0);
    const attendingPeople = guests
      .filter((g) => g.rsvpStatus === "ATTENDING")
      .reduce((s, g) => s + (g.attendingCount || g.invitedCount), 0);
    const declined = guests.filter((g) => g.rsvpStatus === "NOT_ATTENDING").length;
    const pending = guests.filter(
      (g) => g.rsvpStatus === "PENDING" || g.rsvpStatus === "MAYBE"
    ).length;
    const checkedIn = guests.filter((g) => g.checkedIn).length;
    return { invitedPeople, attendingPeople, declined, pending, checkedIn };
  }, [guests]);

  function openNew() {
    setEditing(null);
    setName("");
    setGroupId(groups[0]?.id ?? "");
    setCategory("FRIEND");
    setWhatsapp("");
    setEmail("");
    setInvitedCount("1");
    setRsvpStatus("PENDING");
    setAttendingCount("0");
    setDietary("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(g: GuestDTO) {
    setEditing(g);
    setName(g.name);
    setGroupId(g.groupId ?? "");
    setCategory(g.category);
    setWhatsapp(g.whatsapp ?? g.phone ?? "");
    setEmail(g.email ?? "");
    setInvitedCount(String(g.invitedCount));
    setRsvpStatus(g.rsvpStatus);
    setAttendingCount(String(g.attendingCount));
    setDietary(g.dietaryRequirements ?? "");
    setNotes(g.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/guests/${editing.id}` : "/api/guests",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            groupId: groupId || null,
            category,
            whatsapp: whatsapp || null,
            email: email || null,
            invitedCount: Number(invitedCount) || 1,
            rsvpStatus,
            attendingCount: Number(attendingCount) || 0,
            dietaryRequirements: dietary || null,
            notes: notes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setGuests((prev) =>
          prev.map((g) => (g.id === editing.id ? data.guest : g))
        );
        toast.success("Data tamu diperbarui.");
      } else {
        setGuests((prev) => [data.guest, ...prev]);
        toast.success("Tamu ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan tamu.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddGroup(e: React.FormEvent) {
    e.preventDefault();
    setSavingGroup(true);
    try {
      const res = await fetch("/api/guests/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: groupName, side: groupSide }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGroups((prev) =>
        prev.some((g) => g.id === data.group.id) ? prev : [...prev, data.group]
      );
      setGroupName("");
      setGroupModal(false);
      toast.success("Grup keluarga/tamu ditambahkan.");
    } catch {
      toast.error("Gagal menambah grup.");
    } finally {
      setSavingGroup(false);
    }
  }

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    try {
      const res = await fetch("/api/guests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: csvText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGuests((prev) => [...data.guests, ...prev]);
      toast.success(`${data.importedCount} tamu berhasil diimpor!`);
      setImportModal(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengimpor CSV.");
    } finally {
      setImporting(false);
    }
  }

  function handleCsvFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  function exportCsv() {
    const header = [
      "Nama",
      "Kategori",
      "Grup",
      "WhatsApp",
      "Jumlah Undangan",
      "Status Undangan",
      "Status RSVP",
      "Jumlah Hadir",
      "Check-in",
      "Catatan Diet",
    ];
    const rows = guests.map((g) => [
      g.name,
      g.category,
      g.group?.name ?? "-",
      g.whatsapp ?? "",
      g.invitedCount,
      g.invitationStatus,
      g.rsvpStatus,
      g.attendingCount,
      g.checkedIn ? "YA" : "TIDAK",
      g.dietaryRequirements ?? "",
    ]);
    const csv = buildSafeCsv(header, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daftar-tamu-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function openQrModal(g: GuestDTO) {
    setQrGuest(g);
    const payload = g.guestInvitation?.qrPayload ?? g.id;
    const url = await QRCode.toDataURL(payload, { width: 240, margin: 2 });
    setQrDataUrl(url);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/guests/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setGuests((prev) => prev.filter((g) => g.id !== deleteTarget.id));
      toast.success("Tamu dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus tamu.");
    } finally {
      setDeleting(false);
    }
  }

  function getPersonalInviteUrl(g: GuestDTO) {
    if (!invitationSlug || !g.guestInvitation) return null;
    return `${appUrl}/i/${invitationSlug}?to=${g.guestInvitation.token}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setGroupModal(true)}>
            + Grup Keluarga
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setImportModal(true)}
          >
            <Upload className="h-4 w-4" />
            Impor CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Ekspor CSV
          </Button>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Tamu
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Diundang"
          value={`${stats.invitedPeople} Orang`}
          hint={`${guests.length} undangan terdaftar`}
          icon={Users}
          accent="sage"
        />
        <StatCard
          label="Konfirmasi Hadir"
          value={`${stats.attendingPeople} Orang`}
          hint={`${stats.checkedIn} tamu sudah check-in`}
          icon={UserCheck}
          accent="sage"
        />
        <StatCard
          label="Menunggu / Mungkin"
          value={`${stats.pending} Undangan`}
          hint="Belum konfirmasi final"
          icon={CheckCircle2}
          accent="gold"
        />
        <StatCard
          label="Tidak Hadir"
          value={`${stats.declined} Undangan`}
          hint="Berhalangan hadir"
          icon={UserX}
          accent="neutral"
        />
      </div>

      <Card className="p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
            <Input
              placeholder="Cari nama / WA..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
            <option value="ALL">Semua Kategori</option>
            {Object.entries(GUEST_CAT).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Select
            value={filterGroup}
            onChange={(e) => setFilterGroup(e.target.value)}
          >
            <option value="ALL">Semua Grup</option>
            {groups.map((grp) => (
              <option key={grp.id} value={grp.id}>
                {grp.name}
              </option>
            ))}
          </Select>
          <Select
            value={filterRsvp}
            onChange={(e) => setFilterRsvp(e.target.value)}
          >
            <option value="ALL">Semua RSVP</option>
            <option value="PENDING">Menunggu</option>
            <option value="ATTENDING">Hadir</option>
            <option value="NOT_ATTENDING">Tidak Hadir</option>
            <option value="MAYBE">Mungkin</option>
          </Select>
          <Select value={filterInv} onChange={(e) => setFilterInv(e.target.value)}>
            <option value="ALL">Semua Status Kirim</option>
            <option value="NOT_SENT">Belum Dikirim</option>
            <option value="SHARED">Sudah Dibagikan</option>
            <option value="OPENED">Sudah Dibuka</option>
          </Select>
        </div>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Tamu</TableHead>
              <TableHead>Kategori / Grup</TableHead>
              <TableHead>WhatsApp</TableHead>
              <TableHead>Kuota</TableHead>
              <TableHead>Undangan</TableHead>
              <TableHead>RSVP</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-[#647068]">
                  Belum ada tamu sesuai filter.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((g) => {
                const rsvp = RSVP_BADGE[g.rsvpStatus] ?? RSVP_BADGE.PENDING;
                const personalUrl = getPersonalInviteUrl(g);
                return (
                  <TableRow key={g.id}>
                    <TableCell>
                      <p className="font-medium text-[#1F2421]">{g.name}</p>
                      {g.dietaryRequirements && (
                        <p className="text-[11px] text-[#647068]">
                          Diet: {g.dietaryRequirements}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      <p>{GUEST_CAT[g.category] ?? g.category}</p>
                      {g.group && (
                        <p className="text-[#647068]">{g.group.name}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-[#647068]">
                      {g.whatsapp || g.phone || "-"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {g.invitedCount} org
                      {g.rsvpStatus === "ATTENDING" && (
                        <span className="block text-emerald-700">
                          Hadir: {g.attendingCount}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          g.invitationStatus === "OPENED"
                            ? "success"
                            : g.invitationStatus === "SHARED"
                              ? "default"
                              : "secondary"
                        }
                      >
                        {g.invitationStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 items-start">
                        <Badge variant={rsvp.variant}>{rsvp.label}</Badge>
                        {g.checkedIn && (
                          <Badge variant="gold">Check-in ✓</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {personalUrl && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Salin link undangan personal"
                            onClick={() => {
                              navigator.clipboard.writeText(personalUrl);
                              toast.success("Link personal tamu disalin!");
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          title="QR Code Tamu"
                          onClick={() => openQrModal(g)}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEdit(g)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setDeleteTarget(g)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Add/Edit Guest Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Data Tamu" : "Tambah Tamu Baru"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nama Lengkap Tamu *</Label>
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
                  {Object.entries(GUEST_CAT).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Grup / Keluarga</Label>
                <Select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                >
                  <option value="">Tanpa Grup</option>
                  {groups.map((grp) => (
                    <option key={grp.id} value={grp.id}>
                      {grp.name}
                    </option>
                  ))}
                </Select>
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
                <Label>Jumlah Orang Diundang</Label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={invitedCount}
                  onChange={(e) => setInvitedCount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status RSVP</Label>
                <Select
                  value={rsvpStatus}
                  onChange={(e) => setRsvpStatus(e.target.value)}
                >
                  <option value="PENDING">Menunggu</option>
                  <option value="ATTENDING">Hadir</option>
                  <option value="NOT_ATTENDING">Tidak Hadir</option>
                  <option value="MAYBE">Mungkin</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Jumlah Konfirmasi Hadir</Label>
                <Input
                  type="number"
                  min={0}
                  max={20}
                  value={attendingCount}
                  onChange={(e) => setAttendingCount(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Kebutuhan Khusus / Makanan (Opsional)</Label>
              <Input
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                placeholder="Contoh: Vegetarian / Kursi Roda"
              />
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
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Group Modal */}
      <Dialog open={groupModal} onOpenChange={setGroupModal}>
        <DialogContent onClose={() => setGroupModal(false)}>
          <DialogHeader>
            <DialogTitle>Tambah Grup Tamu / Keluarga</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddGroup} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Grup</Label>
              <Input
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Contoh: Keluarga Besar Bandung"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Pihak</Label>
              <Select
                value={groupSide}
                onChange={(e) => setGroupSide(e.target.value)}
              >
                <option value="SHARED">Bersama</option>
                <option value="PARTNER_1">Pihak Mempelai 1</option>
                <option value="PARTNER_2">Pihak Mempelai 2</option>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGroupModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingGroup}>
                Simpan Grup
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CSV Import Modal */}
      <Dialog open={importModal} onOpenChange={setImportModal}>
        <DialogContent onClose={() => setImportModal(false)} className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Impor Daftar Tamu dari CSV</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleImportCsv} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Pilih File CSV (Opsional)</Label>
              <Input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} />
            </div>
            <div className="space-y-1.5">
              <Label>Format CSV (name,category,whatsapp,invitedCount,groupName,dietaryRequirements)</Label>
              <Textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setImportModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={importing}>
                Impor Sekarang
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* QR & Personal Link Modal */}
      <Dialog
        open={Boolean(qrGuest)}
        onOpenChange={(open) => !open && setQrGuest(null)}
      >
        <DialogContent onClose={() => setQrGuest(null)}>
          {qrGuest && (
            <div className="flex flex-col items-center text-center space-y-4">
              <DialogHeader>
                <DialogTitle>QR Check-in &amp; Link Personal</DialogTitle>
              </DialogHeader>
              <p className="text-sm font-medium">{qrGuest.name}</p>
              {qrDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt="QR Code"
                  className="h-48 w-48 rounded-2xl border border-[#E8DFD3] p-2"
                />
              )}
              <code className="rounded-lg bg-[#FAF8F5] px-3 py-1.5 text-xs">
                {qrGuest.guestInvitation?.qrPayload}
              </code>
              {getPersonalInviteUrl(qrGuest) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(getPersonalInviteUrl(qrGuest)!);
                    toast.success("Link undangan personal disalin.");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin Link Undangan Personal
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Tamu?"
        description={`Tamu "${deleteTarget?.name ?? ""}" beserta token undangannya akan dihapus.`}
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
