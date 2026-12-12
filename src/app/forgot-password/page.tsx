"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Permintaan gagal.");
      setSent(true);
      setDevResetUrl(data.devResetUrl ?? null);
      toast.success("Permintaan reset kata sandi diproses.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Lupa Kata Sandi"
      subtitle="Masukkan email terdaftar untuk membuat tautan pengaturan ulang kata sandi."
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#D4E2D7] bg-[#EBF1EC] p-4 text-sm text-[#1F2421]">
            <p className="font-medium text-[#476251]">
              Tautan reset telah disiapkan.
            </p>
            <p className="mt-1 text-xs text-[#647068]">
              Jika email tersebut terdaftar di EverAfter, silakan ikuti tautan reset kata
              sandi.
            </p>
            {devResetUrl && (
              <div className="mt-3 border-t border-[#D4E2D7] pt-3">
                <p className="text-[11px] font-medium text-[#476251]">
                  Tautan Reset (Mode Pengembangan / Non-SMTP):
                </p>
                <Link
                  href={devResetUrl}
                  className="mt-1 block break-all text-xs underline text-[#1F2421]"
                >
                  {devResetUrl}
                </Link>
              </div>
            )}
          </div>
          <Link href="/login">
            <Button variant="outline" className="w-full">
              Kembali ke Login
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email Akun</Label>
            <Input
              id="email"
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" isLoading={loading}>
            Kirim Tautan Reset
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
