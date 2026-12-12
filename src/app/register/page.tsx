"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeInternalRedirect } from "@/lib/utils";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = sanitizeInternalRedirect(searchParams.get("next"), "");
  const selectedPlan = searchParams.get("plan");
  const selectedTemplate = searchParams.get("template");
  const onboardingParams = new URLSearchParams();
  if (selectedPlan) onboardingParams.set("plan", selectedPlan);
  if (selectedTemplate) onboardingParams.set("template", selectedTemplate);
  const onboardingDestination = onboardingParams.toString()
    ? `/onboarding?${onboardingParams.toString()}`
    : "/onboarding";
  const loginLink = selectedTemplate
    ? `/login?template=${encodeURIComponent(selectedTemplate)}`
    : "/login";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [verificationUrl, setVerificationUrl] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Pendaftaran gagal.");
      }

      toast.success("Akun berhasil dibuat!");
      if (data.verificationUrl && !nextUrl) {
        setVerificationUrl(data.verificationUrl);
      } else {
        router.push(
          nextUrl ||
            (selectedPlan || selectedTemplate
              ? onboardingDestination
              : data.redirectTo || "/onboarding")
        );
        router.refresh();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Pendaftaran gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Mulai Perjalanan Anda"
      subtitle="Buat akun pribadi untuk mulai membangun workspace pernikahan."
    >
      {verificationUrl ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#D4E2D7] bg-[#EBF1EC] p-4 text-sm text-[#1F2421]">
            <p className="font-semibold text-[#476251]">
              Akun Terdaftar — Verifikasi Email (Mode Pengembangan)
            </p>
            <p className="mt-1 text-xs text-[#647068]">
              SMTP belum dikonfigurasi, sehingga tautan verifikasi ditampilkan di bawah.
              Anda juga dapat langsung melanjutkan ke onboarding.
            </p>
            <Link
              href={verificationUrl}
              className="mt-2 block break-all text-xs font-medium text-[#476251] underline"
            >
              {verificationUrl}
            </Link>
          </div>
          <Button
            className="w-full"
            onClick={() => {
              router.push(nextUrl || onboardingDestination);
              router.refresh();
            }}
          >
            Lanjutkan ke Onboarding Pernikahan
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Nama Lengkap</Label>
            <Input
              id="name"
              required
              placeholder="Contoh: Nadia Putri"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">No. WhatsApp (Opsional)</Label>
            <Input
              id="phone"
              placeholder="0812xxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Kata Sandi</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full" isLoading={loading}>
            Daftar &amp; Mulai Rencanakan
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-[#647068]">
        Sudah punya akun?{" "}
        <Link href={loginLink} className="font-semibold text-[#5C7C67] hover:underline">
          Masuk di sini
        </Link>
      </p>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF8F5]" />}>
      <RegisterForm />
    </Suspense>
  );
}
