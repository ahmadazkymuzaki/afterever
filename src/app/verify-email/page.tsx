"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<"loading" | "success" | "error" | "otp">(
    token ? "loading" : "otp"
  );
  const [message, setMessage] = useState("Memverifikasi tautan email Anda...");
  const [channel, setChannel] = useState<"WHATSAPP" | "EMAIL">("WHATSAPP");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busyOtp, setBusyOtp] = useState(false);
  const [otpAvailability, setOtpAvailability] = useState({
    email: false,
    whatsapp: false,
  });

  useEffect(() => {
    fetch("/api/public/platform-config")
      .then((r) => r.json())
      .then((d) => {
        const emailAv = Boolean(d?.otpEmailAvailable);
        const waAv = Boolean(d?.otpWhatsappAvailable);
        setOtpAvailability({ email: emailAv, whatsapp: waAv });
        if (!waAv && emailAv) setChannel("EMAIL");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!token) {
      setStatus("otp");
      return;
    }

    setStatus("loading");
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Verifikasi gagal.");
        setStatus("success");
        setMessage(data.message || "Email berhasil diverifikasi.");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "Token tidak valid.");
      });
  }, [token]);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusyOtp(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          purpose: "ACCOUNT_VERIFY",
          target,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim OTP.");
      setOtpSent(true);
      toast.success(data.message || "Kode OTP dikirim.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim OTP.");
    } finally {
      setBusyOtp(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusyOtp(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          purpose: "ACCOUNT_VERIFY",
          target,
          code,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verifikasi OTP gagal.");
      setStatus("success");
      setMessage(data.message || "Akun berhasil diverifikasi melalui OTP.");
      toast.success("Verifikasi OTP berhasil!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verifikasi OTP gagal.");
    } finally {
      setBusyOtp(false);
    }
  }

  return (
    <AuthShell
      title="Verifikasi Akun"
      subtitle="Konfirmasi email atau nomor WhatsApp akun EverAfter Anda."
    >
      {status !== "otp" ? (
        <div className="flex flex-col items-center gap-4 text-center">
          {status === "loading" && (
            <Loader2 className="h-10 w-10 animate-spin text-[#5C7C67]" />
          )}
          {status === "success" && (
            <CheckCircle2 className="h-12 w-12 text-emerald-600" />
          )}
          {status === "error" && (
            <AlertCircle className="h-12 w-12 text-rose-600" />
          )}
          <p className="text-sm text-[#1F2421]">{message}</p>
          <Link href="/app/dashboard" className="w-full">
            <Button className="w-full">Buka Aplikasi EverAfter</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {!otpAvailability.whatsapp && !otpAvailability.email ? (
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-4 text-center text-xs text-[#647068]">
              Buka tautan verifikasi yang dikirim saat pendaftaran akun, atau masuk ke dashboard untuk melanjutkan persiapan pernikahan Anda.
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                {otpAvailability.whatsapp && (
                  <Button
                    type="button"
                    size="sm"
                    variant={channel === "WHATSAPP" ? "default" : "outline"}
                    onClick={() => {
                      setChannel("WHATSAPP");
                      setOtpSent(false);
                    }}
                  >
                    OTP WhatsApp
                  </Button>
                )}
                {otpAvailability.email && (
                  <Button
                    type="button"
                    size="sm"
                    variant={channel === "EMAIL" ? "default" : "outline"}
                    onClick={() => {
                      setChannel("EMAIL");
                      setOtpSent(false);
                    }}
                  >
                    OTP Email
                  </Button>
                )}
              </div>

              <form onSubmit={handleRequestOtp} className="space-y-3">
                <div className="space-y-1">
                  <Label>
                    {channel === "WHATSAPP" ? "Nomor WhatsApp Terdaftar" : "Alamat Email Terdaftar"}
                  </Label>
                  <Input
                    required
                    placeholder={channel === "WHATSAPP" ? "0812xxxxxxxx" : "nama@email.com"}
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="outline" className="w-full" isLoading={busyOtp}>
                  <ShieldCheck className="h-4 w-4" />
                  Kirim Kode OTP 6 Digit
                </Button>
              </form>

              {otpSent && (
                <form onSubmit={handleVerifyOtp} className="space-y-3 border-t border-[#EFEAE2] pt-3">
                  <div className="space-y-1">
                    <Label>Masukkan Kode OTP</Label>
                    <Input
                      required
                      maxLength={6}
                      placeholder="123456"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </div>
                  <Button type="submit" className="w-full" isLoading={busyOtp}>
                    Verifikasi Kode OTP
                  </Button>
                </form>
              )}
            </>
          )}
          <Link href="/app/dashboard" className="block">
            <Button variant="ghost" className="w-full">Kembali ke Aplikasi</Button>
          </Link>
        </div>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF8F5]" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
