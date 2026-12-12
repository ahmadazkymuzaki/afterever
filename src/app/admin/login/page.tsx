"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeInternalRedirect } from "@/lib/utils";

const showDemoCredentials =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS === "true";

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const nextUrl = sanitizeInternalRedirect(
    searchParams.get("next"),
    "/admin",
    "/admin",
    ["/admin/login"]
  );
  const initialMfa = searchParams.get("mfa") === "required";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaStep, setMfaStep] = useState(initialMfa);
  const [totpCode, setTotpCode] = useState("");
  const [loading, setLoading] = useState(false);

  async function verifyAdminSessionStored(requireMfaVerified: boolean) {
    const meRes = await fetch("/api/admin/auth/me", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!meRes.ok) {
      throw new Error(
        "Login admin berhasil diverifikasi, tetapi browser gagal menyimpan cookie sesi admin untuk host ini."
      );
    }
    const meData = await meRes.json().catch(() => null);
    if (!meData?.admin) {
      throw new Error("Sesi Super Admin tidak ditemukan setelah autentikasi.");
    }
    if (requireMfaVerified && !meData.admin.mfaVerified) {
      throw new Error("Status verifikasi MFA sesi admin belum aktif.");
    }
    return meData.admin;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login Super Admin gagal.");

      await verifyAdminSessionStored(!data.mfaRequired);

      if (data.mfaRequired) {
        setMfaStep(true);
        toast.info("Masukkan 6 digit kode TOTP dari aplikasi Authenticator Anda.");
        return;
      }

      toast.success("Selamat datang di Portal Super Admin EverAfter.");
      window.location.assign(nextUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/mfa/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: totpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kode MFA tidak valid.");

      await verifyAdminSessionStored(true);
      const destination = sanitizeInternalRedirect(
        nextUrl || data.redirectTo,
        "/admin",
        "/admin",
        ["/admin/login"]
      );
      toast.success("Verifikasi MFA berhasil.");
      window.location.assign(destination);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verifikasi MFA gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#18211C] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#2C3B32] bg-[#1F2B24] p-8 text-[#FAF8F5] shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5C7C67] text-white">
            {mfaStep ? <KeyRound className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
          </div>
          <h1 className="font-display text-2xl font-semibold">
            {mfaStep ? "Verifikasi MFA Super Admin" : "EverAfter Platform Admin"}
          </h1>
          <p className="mt-1 text-xs text-[#A8B7AD]">
            {mfaStep
              ? "Masukkan kode 6 digit TOTP dari aplikasi Authenticator Anda."
              : "Portal manajemen SaaS terpisah khusus Platform Owner (SUPER_ADMIN)."}
          </p>
        </div>

        {mfaStep ? (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="totp" className="text-[#FAF8F5]">
                Kode Authenticator (6 Digit)
              </Label>
              <Input
                id="totp"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="123456"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="border-[#36493D] bg-[#151E19] text-center font-mono text-lg tracking-widest text-white"
              />
            </div>
            <Button type="submit" className="w-full" isLoading={loading}>
              Verifikasi &amp; Masuk
            </Button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-email" className="text-[#FAF8F5]">
                Email Super Admin
              </Label>
              <Input
                id="admin-email"
                type="email"
                required
                placeholder="admin@everafter.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="border-[#36493D] bg-[#151E19] text-white"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-password" className="text-[#FAF8F5]">
                Kata Sandi
              </Label>
              <Input
                id="admin-password"
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="border-[#36493D] bg-[#151E19] text-white"
              />
            </div>

            <Button type="submit" className="w-full" isLoading={loading}>
              Masuk ke Portal Admin
            </Button>
          </form>
        )}

        {showDemoCredentials && (
          <div className="mt-5 rounded-xl border border-[#2F4035] bg-[#151E19] p-3 text-xs text-[#A8B7AD]">
            <p className="font-semibold text-[#EBF1EC]">Akun Super Admin Demo:</p>
            <p className="mt-0.5">
              Email: <code className="text-white">admin@everafter.id</code>
            </p>
            <p>
              Password: <code className="text-white">AdminEverAfter123!</code>
            </p>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-[#A8B7AD]">
          Bukan pengelola platform?{" "}
          <Link href="/" className="font-semibold text-[#8AB096] hover:underline">
            Kembali ke beranda pelanggan
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#18211C]" />}>
      <AdminLoginForm />
    </Suspense>
  );
}
