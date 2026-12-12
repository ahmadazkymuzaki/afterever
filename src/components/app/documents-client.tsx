"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Edit2,
  ExternalLink,
  FileText,
  Lock,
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
import { FileUploadField } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateID } from "@/lib/utils";

export interface DocumentDTO {
  id: string;
  workflowType: string;
  name: string;
  description: string | null;
  responsiblePerson: string | null;
  deadline: string | null;
  status: string;
  fileUrl: string | null;
  notes: string | null;
}

const STATUS_META: Record<
  string,
  { label: string; variant: "secondary" | "warning" | "default" | "success" }
> = {
  PENDING: { label: "Belum Siap", variant: "secondary" },
  IN_PROGRESS: { label: "Sedang Diurus", variant: "warning" },
  UPLOADED: { label: "Terunggah", variant: "default" },
  VERIFIED: { label: "Terverifikasi", variant: "success" },
};

export function DocumentsClient({
  initialDocuments,
}: {
  initialDocuments: DocumentDTO[];
}) {
  const [docs, setDocs] = useState<DocumentDTO[]>(initialDocuments);
  const [filterType, setFilterType] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DocumentDTO | null>(null);
  const [workflowType, setWorkflowType] = useState("KUA");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [responsiblePerson, setResponsiblePerson] = useState("");
  const [deadline, setDeadline] = useState("");
  const [status, setStatus] = useState("PENDING");
  const [fileUrl, setFileUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DocumentDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    if (filterType === "ALL") return docs;
    return docs.filter((d) => d.workflowType === filterType);
  }, [docs, filterType]);

  const completedCount = docs.filter(
    (d) => d.status === "UPLOADED" || d.status === "VERIFIED"
  ).length;
  const pct = docs.length > 0 ? Math.round((completedCount / docs.length) * 100) : 0;

  function openNew() {
    setEditing(null);
    setWorkflowType("KUA");
    setName("");
    setDescription("");
    setResponsiblePerson("Kedua Mempelai");
    setDeadline("");
    setStatus("PENDING");
    setFileUrl("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(d: DocumentDTO) {
    setEditing(d);
    setWorkflowType(d.workflowType);
    setName(d.name);
    setDescription(d.description ?? "");
    setResponsiblePerson(d.responsiblePerson ?? "");
    setDeadline(d.deadline ? d.deadline.slice(0, 10) : "");
    setStatus(d.status);
    setFileUrl(d.fileUrl ?? "");
    setNotes(d.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/documents/${editing.id}` : "/api/documents",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workflowType,
            name,
            description: description || null,
            responsiblePerson: responsiblePerson || null,
            deadline: deadline || null,
            status,
            fileUrl: fileUrl || null,
            notes: notes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editing) {
        setDocs((prev) =>
          prev.map((d) => (d.id === editing.id ? data.document : d))
        );
        toast.success("Dokumen diperbarui.");
      } else {
        setDocs((prev) => [...prev, data.document]);
        toast.success("Dokumen ditambahkan.");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function quickStatus(doc: DocumentDTO, nextStatus: string) {
    const res = await fetch(`/api/documents/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const data = await res.json();
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? data.document : d)));
    }
  }

  async function loadTemplate(type: "KUA" | "DUKCAPIL") {
    const res = await fetch("/api/documents/workflow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflowType: type }),
    });
    const data = await res.json();
    if (res.ok) {
      if (data.createdCount > 0) {
        setDocs((prev) => [...prev, ...data.documents]);
        toast.success(`${data.createdCount} checklist ${type} ditambahkan.`);
      } else {
        toast.info(`Checklist ${type} sudah lengkap di daftar Anda.`);
      }
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/documents/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      toast.success("Dokumen dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus dokumen.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => loadTemplate("KUA")}>
            + Checklist KUA
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadTemplate("DUKCAPIL")}
          >
            + Checklist Dukcapil
          </Button>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4" />
          Tambah Dokumen
        </Button>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between text-sm font-medium mb-2">
          <span className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#5C7C67]" />
            Kelengkapan Berkas Nikah ({completedCount}/{docs.length})
          </span>
          <span className="text-[#476251]">{pct}%</span>
        </div>
        <Progress value={pct} />
        <p className="mt-2 text-xs text-[#647068]">
          Seluruh berkas pribadi (KTP, KK, N1-N4) disimpan di direktori privat dan hanya
          dapat dibuka oleh anggota workspace Anda. Persyaratan bersifat dapat disesuaikan
          mengikuti ketentuan KUA / Disdukcapil domisili setempat.
        </p>
      </Card>

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "ALL", label: "Semua" },
          { id: "KUA", label: "KUA (SIMKAH)" },
          { id: "DUKCAPIL", label: "Dukcapil" },
          { id: "OTHER", label: "Lainnya" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterType(f.id)}
            className={cn(
              "rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer",
              filterType === f.id
                ? "bg-[#5C7C67] text-white"
                : "border border-[#E8DFD3] bg-white text-[#647068]"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Belum Ada Daftar Dokumen"
          description="Muat template KUA atau Dukcapil, atau tambahkan dokumen persyaratan nikah secara manual."
          action={<Button onClick={openNew}>Tambah Dokumen</Button>}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((doc) => {
            const st = STATUS_META[doc.status] ?? STATUS_META.PENDING;
            return (
              <Card key={doc.id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{doc.workflowType}</Badge>
                      <Badge variant={st.variant}>{st.label}</Badge>
                      {doc.deadline && (
                        <span className="text-xs text-[#647068]">
                          Tenggat: {formatDateID(doc.deadline)}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#1F2421]">
                      {doc.name}
                    </h3>
                    {doc.description && (
                      <p className="text-xs text-[#647068]">{doc.description}</p>
                    )}
                    <p className="text-xs text-[#647068]">
                      PIC: {doc.responsiblePerson || "-"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {doc.fileUrl && (
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E8DFD3] px-3 py-1.5 text-xs font-medium text-[#476251] hover:bg-[#FAF8F5]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Lihat Berkas
                      </a>
                    )}
                    <Select
                      value={doc.status}
                      onChange={(e) => quickStatus(doc, e.target.value)}
                      className="h-8 w-36 text-xs"
                    >
                      <option value="PENDING">Belum Siap</option>
                      <option value="IN_PROGRESS">Sedang Diurus</option>
                      <option value="UPLOADED">Terunggah</option>
                      <option value="VERIFIED">Terverifikasi</option>
                    </Select>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEdit(doc)}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteTarget(doc)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent onClose={() => setModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Dokumen Nikah" : "Tambah Dokumen Nikah"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nama Dokumen *</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Alur Pendaftaran</Label>
                <Select
                  value={workflowType}
                  onChange={(e) => setWorkflowType(e.target.value)}
                >
                  <option value="KUA">KUA</option>
                  <option value="DUKCAPIL">Dukcapil</option>
                  <option value="OTHER">Lainnya</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="PENDING">Belum Siap</option>
                  <option value="IN_PROGRESS">Sedang Diurus</option>
                  <option value="UPLOADED">Terunggah</option>
                  <option value="VERIFIED">Terverifikasi</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Penanggung Jawab</Label>
                <Input
                  value={responsiblePerson}
                  onChange={(e) => setResponsiblePerson(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Batas Waktu</Label>
                <Input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Unggah File Berkas (Privat PDF/Gambar)</Label>
              <FileUploadField
                module="DOCUMENT"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                value={fileUrl}
                onChange={(url) => {
                  setFileUrl(url);
                  if (url && status === "PENDING") setStatus("UPLOADED");
                }}
                label="Unggah Dokumen Privat"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Deskripsi / Catatan</Label>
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
                <CheckCircle2 className="h-4 w-4" />
                Simpan Dokumen
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Dokumen?"
        description={`Dokumen "${deleteTarget?.name ?? ""}" akan dihapus dari checklist.`}
        isLoading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
