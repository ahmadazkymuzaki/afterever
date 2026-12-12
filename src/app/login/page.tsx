"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeInternalRedirect } from "@/lib/utils";

const showDemoCredentials =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS === "true";

function LoginForm() {
  const searchParams = useSearchParams();
  const selectedTemplate = searchParams.get("template");
  const nextUrl = sanitizeInternalRedirect(
    searchParams.get("next") ||
      (selectedTemplate
        ? `/app/invitations?selectTemplate=${encodeURIComponent(selectedTemplate)}`
        : ""),
    "",
    undefined,
    ["/login", "/register", "/admin/login"]
  );

  const [mode, setMode] = useState<"PASSWORD" | "OTP">("PASSWORD");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [otpAvailability, setOtpAvailability] = useState({
    email: false,
    whatsapp: false,
  });
  const [otpChannel, setOtpChannel] = useState<"WHATSAPP" | "EMAIL">("WHATSAPP");
  const [otpTarget, setOtpTarget] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  useEffect(() => {
    fetch("/api/public/platform-config")
      .then((r) => r.json())
      .then((d) => {
        const emailAv = Boolean(d?.otpEmailAvailable);
        const waAv = Boolean(d?.otpWhatsappAvailable);
        setOtpAvailability({ email: emailAv, whatsapp: waAv });
        if (!waAv && emailAv) setOtpChannel("EMAIL");
      })
      .catch(() => {});
  }, []);

  async function verifySessionStoredOrThrow() {
    const meRes = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!meRes.ok) {
      throw new Error(
        "Autentikasi diverifikasi, tetapi browser gagal menyimpan cookie sesi untuk host ini."
      );
    }
    const meData = await meRes.json().catch(() => null);
    if (!meData?.user) {
      throw new Error("Sesi pengguna tidak ditemukan setelah login.");
    }
    return meData;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Login gagal.");
      }

      await verifySessionStoredOrThrow();
      const destination = sanitizeInternalRedirect(
        nextUrl || data.redirectTo,
        "/app/dashboard",
        undefined,
        ["/login", "/register", "/admin/login"]
      );
      toast.success("Berhasil masuk ke EverAfter.");
      window.location.assign(destination);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestLoginOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: otpChannel,
          purpose: "LOGIN_OTP",
          target: otpTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim kode OTP.");
      setOtpSent(true);
      toast.success(data.message || "Kode OTP dikirim.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim kode OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyLoginOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: otpChannel,
          purpose: "LOGIN_OTP",
          target: otpTarget,
          code: otpCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verifikasi OTP gagal.");

      await verifySessionStoredOrThrow();
      const destination = sanitizeInternalRedirect(
        nextUrl || data.redirectTo,
        "/app/dashboard",
        undefined,
        ["/login", "/register", "/admin/login"]
      );
      toast.success("Berhasil masuk dengan OTP.");
      window.location.assign(destination);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verifikasi OTP gagal.");
    } finally {
      setLoading(false);
    }
  }

  const hasOtpOption = otpAvailability.whatsapp || otpAvailability.email;

  return (
    <AuthShell
      title="Selamat Datang Kembali"
      subtitle="Masuk untuk melanjutkan persiapan pernikahan Anda bersama pasangan."
    >
      {hasOtpOption && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-[#FAF8F5] p-1 border border-[#EFEAE2]">
          <button
            type="button"
            onClick={() => setMode("PASSWORD")}
            className={`rounded-lg py-1.5 text-xs font-medium transition cursor-pointer ${
              mode === "PASSWORD"
                ? "bg-white text-[#1F2421] shadow-xs"
                : "text-[#647068]"
            }`}
          >
            Kata Sandi
          </button>
          <button
            type="button"
            onClick={() => setMode("OTP")}
            className={`rounded-lg py-1.5 text-xs font-medium transition cursor-pointer ${
              mode === "OTP"
                ? "bg-white text-[#1F2421] shadow-xs"
                : "text-[#647068]"
            }`}
          >
            Masuk dengan OTP
          </button>
        </div>
      )}

      {mode === "OTP" && hasOtpOption ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            {otpAvailability.whatsapp && (
              <Button
                type="button"
                size="sm"
                variant={otpChannel === "WHATSAPP" ? "default" : "outline"}
                onClick={() => {
                  setOtpChannel("WHATSAPP");
                  setOtpSent(false);
                }}
              >
                WhatsApp
              </Button>
            )}
            {otpAvailability.email && (
              <Button
                type="button"
                size="sm"
                variant={otpChannel === "EMAIL" ? "default" : "outline"}
                onClick={() => {
                  setOtpChannel("EMAIL");
                  setOtpSent(false);
                }}
              >
                Email
              </Button>
            )}
          </div>
          <form onSubmit={handleRequestLoginOtp} className="space-y-3">
            <div className="space-y-1.5">
              <Label>
                {otpChannel === "WHATSAPP" ? "Nomor WhatsApp" : "Alamat Email"}
              </Label>
              <Input
                required
                placeholder={
                  otpChannel === "WHATSAPP" ? "0812xxxxxxxx" : "nama@email.com"
                }
                value={otpTarget}
                onChange={(e) => setOtpTarget(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              className="w-full"
              isLoading={loading}
            >
              Kirim Kode OTP
            </Button>
          </form>

          {otpSent && (
            <form
              onSubmit={handleVerifyLoginOtp}
              className="space-y-3 border-t border-[#EFEAE2] pt-3"
            >
              <div className="space-y-1.5">
                <Label>Kode OTP 6 Digit</Label>
                <Input
                  required
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" isLoading={loading}>
                Verifikasi &amp; Masuk
              </Button>
            </form>
          )}
        </div>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-4">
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
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Kata Sandi</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#5C7C67] hover:underline"
            >
              Lupa kata sandi?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            required
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <Button type="submit" className="w-full" isLoading={loading}>
          Masuk ke Workspace
        </Button>
      </form>
      )}

      {showDemoCredentials && (
        <div className="mt-5 rounded-xl bg-[#FAF8F5] p-3 text-xs text-[#647068] border border-[#EFEAE2]">
          <p className="font-medium text-[#1F2421]">Akun Demo Pasangan:</p>
          <p className="mt-0.5">
            Email: <code>ahmad@everafter.id</code> atau <code>nadia@everafter.id</code>
          </p>
          <p>
            Password: <code>Password123!</code>
          </p>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-[#647068]">
        Belum memiliki akun?{" "}
        <Link
          href={
            selectedTemplate
              ? `/register?template=${encodeURIComponent(selectedTemplate)}`
              : "/register"
          }
          className="font-semibold text-[#5C7C67] hover:underline"
        >
          Daftar Sekarang
        </Link>
      </p>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF8F5]" />}>
      <LoginForm />
    </Suspense>
  );
}
