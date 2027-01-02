"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { formatDateID } from "@/lib/utils";

export interface AdminWorkspaceRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  createdAt: string;
  ownerEmail: string | null;
  memberCount: number;
  guestCount: number;
  fileCount: number;
  planName: string;
  subscriptionStatus: string;
}

export function AdminWorkspacesClient({
  initialWorkspaces,
}: {
  initialWorkspaces: AdminWorkspaceRow[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialWorkspaces);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminWorkspaceRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = rows.filter((w) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      w.name.toLowerCase().includes(q) ||
      w.slug.toLowerCase().includes(q) ||
      (w.ownerEmail ?? "").toLowerCase().includes(q)
    );
  });

  async function toggleStatus(ws: AdminWorkspaceRow) {
    const nextStatus = ws.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusyId(ws.id);
    try {
      const res = await fetch(`/api/admin/workspaces/${ws.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui workspace.");

      setRows((prev) =>
        prev.map((r) => (r.id === ws.id ? { ...r, status: data.workspace.status } : r))
      );
      toast.success(`Status workspace "${ws.name}" diubah menjadi ${nextStatus}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui workspace.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/workspaces/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus workspace.");

      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success(
        `Workspace "${deleteTarget.name}" beserta ${data.deletedFilesCount} file berhasil dihapus permanen.`
      );
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus workspace.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Input
        placeholder="Cari nama workspace, slug, atau email owner..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="max-w-sm"
      />

      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
              <th className="py-2.5 pr-4">Workspace</th>
              <th className="py-2.5 pr-4">Owner</th>
              <th className="py-2.5 pr-4">Paket &amp; Status</th>
              <th className="py-2.5 pr-4">Penggunaan</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 pr-4">Dibuat</th>
              <th className="py-2.5">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((w) => (
              <tr key={w.id} className="border-b border-[#EFEAE2]/70">
                <td className="py-3 pr-4">
                  <p className="font-medium text-[#1F2421]">{w.name}</p>
                  <p className="font-mono text-xs text-[#647068]">/{w.slug}</p>
                </td>
                <td className="py-3 pr-4 text-xs text-[#647068]">
                  {w.ownerEmail || "-"} ({w.memberCount} anggota)
                </td>
                <td className="py-3 pr-4 text-xs">
                  <p className="font-semibold text-[#476251]">{w.planName}</p>
                  <p className="text-[#647068]">{w.subscriptionStatus}</p>
                </td>
                <td className="py-3 pr-4 text-xs text-[#647068]">
                  {w.guestCount} tamu · {w.fileCount} file
                </td>
                <td className="py-3 pr-4">
                  <Badge
                    className={
                      w.status === "ACTIVE"
                        ? "bg-[#EBF1EC] text-[#476251]"
                        : "bg-rose-50 text-rose-700"
                    }
                  >
                    {w.status}
                  </Badge>
                </td>
                <td className="py-3 pr-4 text-xs text-[#647068]">
                  {formatDateID(w.createdAt)}
                </td>
                <td className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant={w.status === "ACTIVE" ? "outline" : "default"}
                      size="sm"
                      isLoading={busyId === w.id}
                      onClick={() => toggleStatus(w)}
                    >
                      {w.status === "ACTIVE" ? "Tangguhkan" : "Aktifkan"}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={busyId === w.id}
                      onClick={() => setDeleteTarget(w)}
                      title={`Hapus permanen workspace ${w.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </Button>
                  </div>
                </td>
              </tr>
            ))}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-[#647068]">
                  Tidak ada workspace yang cocok dengan pencarian.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title={
          deleteTarget
            ? `Hapus workspace "${deleteTarget.name}"?`
            : "Hapus workspace?"
        }
        description={
          deleteTarget
            ? `Workspace /${deleteTarget.slug} beserta seluruh data pernikahan, undangan digital, ${deleteTarget.guestCount} data tamu, dan ${deleteTarget.fileCount} file unggahan akan dihapus permanen. Akun login pengguna tidak ikut terhapus.`
            : ""
        }
        confirmLabel="Ya, Hapus Workspace"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
