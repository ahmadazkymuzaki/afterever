"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, MailPlus, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { FileUploadField } from "@/components/ui/file-upload";
import { formatDateID } from "@/lib/utils";

interface MemberItem {
  id: string;
  role: string;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    profile: { avatarUrl: string | null; phone: string | null } | null;
  };
}

interface InvitationItem {
  id: string;
  email: string;
  status: string;
  token: string;
  expiresAt: string;
}

export function SettingsClient({
  user,
  role,
  members,
  invitations: initialInvitations,
  appUrl,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerifiedAt: string | null;
    phone: string;
    bio: string;
    avatarUrl: string;
  };
  role: "OWNER" | "PARTNER";
  members: MemberItem[];
  invitations: InvitationItem[];
  appUrl: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [bio, setBio] = useState(user.bio);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [partnerEmail, setPartnerEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [latestInviteUrl, setLatestInviteUrl] = useState<string | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          bio,
          avatarUrl,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan akun.");
      toast.success("Pengaturan akun berhasil diperbarui.");
      setCurrentPassword("");
      setNewPassword("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan akun.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleInvitePartner(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await fetch("/api/workspace/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: partnerEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim undangan.");
      setInvitations((prev) => [data.invitation, ...prev]);
      setLatestInviteUrl(data.inviteUrl);
      setPartnerEmail("");
      toast.success("Undangan pasangan berhasil dibuat!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim undangan.");
    } finally {
      setInviting(false);
    }
  }

  async function handleRevoke(id: string) {
    const res = await fetch(`/api/workspace/invite?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setInvitations((prev) =>
        prev.map((inv) => (inv.id === id ? { ...inv, status: "REVOKED" } : inv))
      );
      toast.success("Undangan dibatalkan.");
    }
  }

  function copyLink(url: string) {
    navigator.clipboard.writeText(url);
    toast.success("Tautan undangan disalin ke clipboard.");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Account Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Profil Akun Pribadi</CardTitle>
          <CardDescription>
            Kelola nama tampilan, foto profil, nomor WhatsApp, dan kata sandi akun Anda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-[#FAF8F5] p-3">
              <div className="text-xs">
                <p className="font-medium text-[#1F2421]">{user.email}</p>
                <p className="text-[#647068]">
                  Status email:{" "}
                  {user.emailVerifiedAt ? "Terverifikasi" : "Belum terverifikasi"}
                </p>
              </div>
              <Badge variant={user.emailVerifiedAt ? "success" : "warning"}>
                {user.emailVerifiedAt ? "Aktif" : "Pending"}
              </Badge>
            </div>

            <div className="space-y-1.5">
              <Label>Foto Profil</Label>
              <FileUploadField
                module="PROFILE"
                value={avatarUrl}
                onChange={setAvatarUrl}
                label="Unggah Foto Profil"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Nama Lengkap</Label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>No. WhatsApp</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label>Catatan Singkat</Label>
              <Input value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>

            <div className="border-t border-[#EFEAE2] pt-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
                Ubah Kata Sandi (Opsional)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  type="password"
                  placeholder="Kata sandi saat ini"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder="Kata sandi baru (min 8)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <Button type="submit" isLoading={savingProfile}>
              Simpan Pengaturan Akun
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Couple Workspace Collaboration */}
      <Card>
        <CardHeader>
          <CardTitle>Kolaborasi Pasangan</CardTitle>
          <CardDescription>
            Undang pasangan Anda agar dapat masuk menggunakan akunnya sendiri dan
            mengelola pernikahan bersama.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Anggota Workspace ({members.length})
            </p>
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-[#EFEAE2] p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={m.user.profile?.avatarUrl}
                    name={m.user.name}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1F2421]">
                      {m.user.name}
                    </p>
                    <p className="truncate text-xs text-[#647068]">{m.user.email}</p>
                  </div>
                </div>
                <Badge variant={m.role === "OWNER" ? "default" : "gold"}>
                  <UserCheck className="h-3 w-3" />
                  {m.role}
                </Badge>
              </div>
            ))}
          </div>

          {role === "OWNER" && (
            <form
              onSubmit={handleInvitePartner}
              className="space-y-3 border-t border-[#EFEAE2] pt-4"
            >
              <Label htmlFor="partnerEmail">Undang Pasangan via Email</Label>
              <div className="flex gap-2">
                <Input
                  id="partnerEmail"
                  type="email"
                  required
                  placeholder="pasangan@email.com"
                  value={partnerEmail}
                  onChange={(e) => setPartnerEmail(e.target.value)}
                />
                <Button type="submit" isLoading={inviting}>
                  <MailPlus className="h-4 w-4" />
                  Undang
                </Button>
              </div>
            </form>
          )}

          {latestInviteUrl && (
            <div className="rounded-xl border border-[#D4E2D7] bg-[#EBF1EC] p-3 text-xs">
              <p className="font-semibold text-[#476251]">
                Tautan Undangan Pasangan Siap Dibagikan:
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <code className="truncate text-[#1F2421]">{latestInviteUrl}</code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyLink(latestInviteUrl)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin
                </Button>
              </div>
            </div>
          )}

          {invitations.length > 0 && (
            <div className="space-y-2 border-t border-[#EFEAE2] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
                Riwayat Undangan
              </p>
              {invitations.map((inv) => {
                const url = `${appUrl}/invite/${inv.token}`;
                return (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#1F2421]">
                        {inv.email}
                      </p>
                      <p className="text-[#647068]">
                        Berlaku s.d. {formatDateID(inv.expiresAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          inv.status === "ACCEPTED"
                            ? "success"
                            : inv.status === "PENDING"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {inv.status}
                      </Badge>
                      {inv.status === "PENDING" && (
                        <>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            title="Salin tautan undangan"
                            onClick={() => copyLink(url)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          {role === "OWNER" && (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="Batalkan undangan"
                              onClick={() => handleRevoke(inv.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
