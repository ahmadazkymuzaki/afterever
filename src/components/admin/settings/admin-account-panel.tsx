"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AdminAccountInfo {
  id: string;
  name: string;
  email: string;
}

export function AdminAccountPanel({
  initialAccount,
}: {
  initialAccount: AdminAccountInfo;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialAccount.name);
  const [email, setEmail] = useState(initialAccount.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!currentPassword) {
      toast.error("Masukkan password saat ini untuk mengonfirmasi perubahan.");
      return;
    }

    if (newPassword && newPassword !== confirmNewPassword) {
      toast.error("Konfirmasi password baru tidak sama.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          currentPassword,
          newPassword: newPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal memperbarui akun Super Admin.");
      }

      setName(data.user.name);
      setEmail(data.user.email);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success("Profil & kredensial Super Admin berhasil diperbarui.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui akun.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-6 space-y-4">
      <div className="flex items-center gap-2">
        <UserCog className="h-5 w-5 text-[#5C7C67]" />
        <div>
          <h2 className="font-display text-xl font-semibold text-[#1F2421]">
            Profil &amp; Kredensial Akun Super Admin
          </h2>
          <p className="text-xs text-[#647068]">
            Ubah nama tampilan, alamat email login, atau kata sandi akun Super Admin Anda.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="admin-acc-name">Nama Super Admin</Label>
            <Input
              id="admin-acc-name"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Super Admin EverAfter"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-acc-email">Email Login Super Admin</Label>
            <Input
              id="admin-acc-email"
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@domainanda.com"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#EFEAE2] bg-[#FAF8F5] p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F2421]">
            <KeyRound className="h-3.5 w-3.5 text-[#5C7C67]" />
            Ganti Password (Opsional) &amp; Konfirmasi Keamanan
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="admin-new-pw">Password Baru (Kosongkan jika tidak diganti)</Label>
              <Input
                id="admin-new-pw"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-confirm-pw">Ulangi Password Baru</Label>
              <Input
                id="admin-confirm-pw"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Ketik ulang password baru"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <Label htmlFor="admin-cur-pw">
              Password Saat Ini <span className="text-rose-600">*</span>
            </Label>
            <Input
              id="admin-cur-pw"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Wajib diisi untuk menyimpan perubahan email atau password"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" isLoading={saving}>
            <Save className="h-4 w-4" />
            Simpan Akun Super Admin
          </Button>
        </div>
      </form>
    </Card>
  );
}
