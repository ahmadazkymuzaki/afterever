"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/ui/stat-card";
import { formatDateTimeID } from "@/lib/utils";

export interface CheckinGuestDTO {
  id: string;
  name: string;
  category: string;
  invitedCount: number;
  attendingCount: number;
  rsvpStatus: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  groupName: string | null;
  qrPayload: string | null;
}

export function CheckinClient({
  initialGuests,
}: {
  initialGuests: CheckinGuestDTO[];
}) {
  const [guests, setGuests] = useState<CheckinGuestDTO[]>(initialGuests);
  const [manualCode, setManualCode] = useState("");
  const [search, setSearch] = useState("");
  const [processing, setProcessing] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "duplicate" | "error";
    message: string;
    guestName?: string;
    time?: string | null;
  } | null>(null);

  // Camera scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stats = useMemo(() => {
    const total = guests.length;
    const checkedInCount = guests.filter((g) => g.checkedIn).length;
    const totalPeopleCheckedIn = guests
      .filter((g) => g.checkedIn)
      .reduce((s, g) => s + (g.attendingCount || g.invitedCount), 0);
    return { total, checkedInCount, totalPeopleCheckedIn };
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return guests.slice(0, 15);
    return guests.filter((g) => g.name.toLowerCase().includes(q));
  }, [guests, search]);

  const recentCheckins = useMemo(
    () =>
      guests
        .filter((g) => g.checkedIn && g.checkedInAt)
        .sort(
          (a, b) =>
            new Date(b.checkedInAt!).getTime() - new Date(a.checkedInAt!).getTime()
        )
        .slice(0, 10),
    [guests]
  );

  async function processCheckin(payload: { qrPayload?: string; guestId?: string }) {
    setProcessing(true);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.status === 409) {
        setFeedback({
          type: "duplicate",
          message: data.error,
          guestName: data.guest?.name,
          time: data.guest?.checkedInAt,
        });
        toast.warning(data.error);
        return;
      }

      if (!res.ok) {
        setFeedback({ type: "error", message: data.error || "Check-in gagal." });
        toast.error(data.error || "Check-in gagal.");
        return;
      }

      setGuests((prev) =>
        prev.map((g) =>
          g.id === data.guest.id
            ? {
                ...g,
                checkedIn: true,
                checkedInAt: data.guest.checkedInAt,
                rsvpStatus: data.guest.rsvpStatus,
                attendingCount: data.guest.attendingCount,
              }
            : g
        )
      );
      setFeedback({
        type: "success",
        message: "Check-in berhasil diverifikasi!",
        guestName: data.guest.name,
        time: data.guest.checkedInAt,
      });
      setManualCode("");
      toast.success(`Selamat datang, ${data.guest.name}!`);
    } finally {
      setProcessing(false);
    }
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (el: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
          };
        }
      ).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        toast.info(
          "Kamera aktif. Browser ini tidak mendukung BarcodeDetector otomatis—gunakan input kode QR manual."
        );
        return;
      }

      const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
      const loop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            stopCamera();
            await processCheckin({ qrPayload: codes[0].rawValue });
            return;
          }
        } catch {
          // ignore frame read error
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    } catch {
      toast.error("Tidak dapat mengakses kamera perangkat.");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Tamu Check-in"
          value={`${stats.checkedInCount} / ${stats.total}`}
          hint="Undangan hadir di lokasi"
          icon={UserCheck}
          accent="sage"
        />
        <StatCard
          label="Total Orang Masuk"
          value={`${stats.totalPeopleCheckedIn} Orang`}
          hint="Berdasarkan jumlah pendamping"
          icon={Users}
          accent="gold"
        />
        <StatCard
          label="Tingkat Kehadiran"
          value={`${
            stats.total > 0
              ? Math.round((stats.checkedInCount / stats.total) * 100)
              : 0
          }%`}
          hint="Dari daftar tamu terdaftar"
          icon={QrCode}
          accent="sage"
        />
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : feedback.type === "duplicate"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          )}
          <div>
            <p className="font-semibold">
              {feedback.guestName ? `${feedback.guestName} — ` : ""}
              {feedback.message}
            </p>
            {feedback.time && (
              <p className="text-xs opacity-80">
                Waktu check-in: {formatDateTimeID(feedback.time)}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Scanner & Manual Code */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Scan QR atau Masukkan Kode</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFD5C7] bg-[#FAF8F5] p-4">
              {scanning ? (
                <div className="w-full space-y-3 text-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="mx-auto max-h-60 w-full rounded-xl bg-black object-cover"
                  />
                  <Button variant="outline" size="sm" onClick={stopCamera}>
                    <CameraOff className="h-4 w-4" />
                    Matikan Kamera
                  </Button>
                </div>
              ) : (
                <div className="py-6 text-center space-y-3">
                  <QrCode className="mx-auto h-10 w-10 text-[#5C7C67]" />
                  <p className="text-xs text-[#647068]">
                    Gunakan kamera ponsel untuk memindai QR undangan tamu.
                  </p>
                  <Button variant="outline" size="sm" onClick={startCamera}>
                    <Camera className="h-4 w-4" />
                    Aktifkan Kamera Scanner
                  </Button>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualCode.trim()) {
                  void processCheckin({ qrPayload: manualCode.trim() });
                }
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="Tempel kode QR (EA-...) atau token tamu"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
              />
              <Button type="submit" isLoading={processing}>
                Verifikasi
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Quick Search Check-in */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cari Nama Tamu Manual</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
              <Input
                placeholder="Ketik nama tamu..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {filteredGuests.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#EFEAE2] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1F2421]">{g.name}</p>
                    <p className="text-[#647068]">
                      Kuota: {g.invitedCount} org
                      {g.groupName ? ` · ${g.groupName}` : ""}
                    </p>
                  </div>
                  {g.checkedIn ? (
                    <Badge variant="success">
                      Hadir ·{" "}
                      {g.checkedInAt ? formatDateTimeID(g.checkedInAt) : ""}
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      disabled={processing}
                      onClick={() => processCheckin({ guestId: g.id })}
                    >
                      Check-in
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Check-ins */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riwayat Check-in Terbaru</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {recentCheckins.length === 0 ? (
            <p className="text-sm text-[#647068]">Belum ada tamu yang check-in.</p>
          ) : (
            recentCheckins.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-4 py-2.5 text-sm"
              >
                <span className="font-medium">{g.name}</span>
                <span className="text-xs text-[#647068]">
                  {g.checkedInAt ? formatDateTimeID(g.checkedInAt) : "-"}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
