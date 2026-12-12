"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HeartHandshake, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { formatDateID } from "@/lib/utils";

interface InviteInfo {
  id: string;
  email: string;
  status: string;
  expiresAt: string;
  workspaceName: string;
  invitedByName: string;
}

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;

  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`/api/workspace/invite/${token}`).then((r) => r.json()),
      fetch("/api/auth/me").then((r) => (r.ok ? r.json() : { user: null })),
    ])
      .then(([invData, meData]) => {
        if (invData.error) {
          setError(invData.error);
        } else {
          setInvite(invData.invitation);
        }
        setCurrentUserEmail(meData.user?.email ?? null);
      })
      .catch(() => setError("Gagal memuat undangan."))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleAccept() {
    setAccepting(true);
    try {
      const res = await fetch(`/api/workspace/invite/${token}/accept`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menerima undangan.");
      toast.success("Berhasil bergabung ke workspace pasangan!");
      router.push(data.redirectTo || "/app/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menerima undangan.");
    } finally {
      setAccepting(false);
    }
  }

  return (
    <AuthShell
      title="Undangan Kolaborasi Pasangan"
      subtitle="Bergabung ke workspace persiapan pernikahan bersama."
    >
      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-[#5C7C67]" />
        </div>
      ) : error || !invite ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-rose-700">{error || "Undangan tidak valid."}</p>
          <Link href="/">
            <Button variant="outline" className="w-full">
              Kembali ke Beranda
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-4 text-sm">
            <div className="flex items-center gap-2 text-[#5C7C67]">
              <HeartHandshake className="h-4 w-4" />
              <span className="font-semibold">{invite.workspaceName}</span>
            </div>
            <p className="mt-2 text-xs text-[#647068]">
              Diundang oleh <strong>{invite.invitedByName}</strong> untuk email{" "}
              <strong>{invite.email}</strong>
            </p>
            <p className="mt-1 text-xs text-[#647068]">
              Status: {invite.status} · Berlaku hingga {formatDateID(invite.expiresAt)}
            </p>
          </div>

          {invite.status !== "PENDING" ? (
            <Link href="/app/dashboard">
              <Button className="w-full">Buka Dashboard</Button>
            </Link>
          ) : currentUserEmail ? (
            <div className="space-y-3">
              <p className="text-center text-xs text-[#647068]">
                Anda saat ini masuk sebagai <strong>{currentUserEmail}</strong>.
              </p>
              <Button
                className="w-full"
                isLoading={accepting}
                onClick={handleAccept}
              >
                Terima &amp; Gabung ke Workspace
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-center text-xs text-[#647068]">
                Silakan masuk atau daftar menggunakan email{" "}
                <strong>{invite.email}</strong> untuk menerima undangan ini.
              </p>
              <Link href={`/register?next=/invite/${token}`} className="block">
                <Button className="w-full">Daftar Akun Partner</Button>
              </Link>
              <Link href={`/login?next=/invite/${token}`} className="block">
                <Button variant="outline" className="w-full">
                  Masuk dengan Akun yang Ada
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </AuthShell>
  );
}
