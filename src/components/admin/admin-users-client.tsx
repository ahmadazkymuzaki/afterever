"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { formatDateID } from "@/lib/utils";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  status: string;
  suspendedReason: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
  isSuperAdmin: boolean;
  workspaceName: string | null;
  planName: string | null;
}

export function AdminUsersClient({ initialUsers }: { initialUsers: AdminUserRow[] }) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  async function toggleStatus(user: AdminUserRow) {
    const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const reason =
      nextStatus === "SUSPENDED"
        ? "Ditangguhkan melalui Konsol Super Admin"
        : undefined;

    setBusyId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, suspendedReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui status user.");

      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id
            ? { ...u, status: data.user.status, suspendedReason: data.user.suspendedReason }
            : u
        )
      );
      toast.success(
        nextStatus === "SUSPENDED"
          ? `Akun ${user.email} telah ditangguhkan.`
          : `Akun ${user.email} telah diaktifkan kembali.`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui akun.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus pengguna.");

      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      toast.success(
        data.deletedWorkspacesCount > 0
          ? `Akun ${deleteTarget.email} beserta workspace & ${data.deletedFilesCount} file berhasil dihapus permanen.`
          : `Akun ${deleteTarget.email} berhasil dihapus permanen.`
      );
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus pengguna.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B948D]" />
        <Input
          placeholder="Cari nama atau email..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
              <th className="py-2.5 pr-4">Pengguna</th>
              <th className="py-2.5 pr-4">Workspace &amp; Paket</th>
              <th className="py-2.5 pr-4">Verifikasi</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 pr-4">Terdaftar</th>
              <th className="py-2.5">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-[#EFEAE2]/70">
                <td className="py-3 pr-4">
                  <p className="font-medium text-[#1F2421]">
                    {u.name}
                    {u.isSuperAdmin && (
                      <Badge className="ml-2 bg-[#18211C] text-white">SUPER ADMIN</Badge>
                    )}
                  </p>
                  <p className="text-xs text-[#647068]">{u.email}</p>
                </td>
                <td className="py-3 pr-4 text-xs">
                  <p className="text-[#1F2421]">{u.workspaceName || "-"}</p>
                  {u.planName && <p className="text-[#5C7C67]">{u.planName}</p>}
                </td>
                <td className="py-3 pr-4 text-xs">
                  {u.emailVerifiedAt ? (
                    <Badge className="bg-[#EBF1EC] text-[#476251]">Terverifikasi</Badge>
                  ) : (
                    <Badge className="bg-amber-50 text-amber-800">Belum Verifikasi</Badge>
                  )}
                </td>
                <td className="py-3 pr-4">
                  <Badge
                    className={
                      u.status === "ACTIVE"
                        ? "bg-[#EBF1EC] text-[#476251]"
                        : "bg-rose-50 text-rose-700"
                    }
                  >
                    {u.status}
                  </Badge>
                </td>
                <td className="py-3 pr-4 text-xs text-[#647068]">
                  {formatDateID(u.createdAt)}
                </td>
                <td className="py-3">
                  {!u.isSuperAdmin && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant={u.status === "ACTIVE" ? "outline" : "default"}
                        size="sm"
                        isLoading={busyId === u.id}
                        onClick={() => toggleStatus(u)}
                      >
                        {u.status === "ACTIVE" ? "Tangguhkan" : "Aktifkan"}
                      </Button>

                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={busyId === u.id}
                        onClick={() => setDeleteTarget(u)}
                        title={`Hapus permanen akun ${u.email}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-[#647068]">
                  Tidak ada pengguna yang cocok dengan pencarian.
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
        title={deleteTarget ? `Hapus pengguna "${deleteTarget.name}"?` : "Hapus pengguna?"}
        description={
          deleteTarget
            ? `Akun ${deleteTarget.email} akan dihapus secara permanen dan tidak dapat dikembalikan.${
                deleteTarget.workspaceName
                  ? ` Jika pengguna ini adalah satu-satunya anggota pada workspace "${deleteTarget.workspaceName}", seluruh data pernikahan, undangan digital, dan file unggahannya juga akan ikut dihapus permanen.`
                  : ""
              }`
            : ""
        }
        confirmLabel="Ya, Hapus Permanen"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
