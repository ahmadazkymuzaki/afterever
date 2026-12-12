"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Wallet,
  Gem,
  Send,
  CalendarDays,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

const TABS = [
  { id: "overview", label: "Ringkasan", icon: CalendarDays },
  { id: "budget", label: "Anggaran & Tabungan", icon: Wallet },
  { id: "mahar", label: "Mahar & Seserahan", icon: Gem },
  { id: "invitation", label: "Undangan & WhatsApp", icon: Send },
] as const;

export function DashboardPreview() {
  const [active, setActive] = useState<(typeof TABS)[number]["id"]>("overview");

  return (
    <div className="rounded-3xl border border-[#E8DFD3] bg-white p-3 shadow-[0_24px_60px_-20px_rgba(31,36,33,0.14)] sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE2] pb-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D99B9B]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#DEC48C]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#8FB199]" />
          <span className="ml-2 text-xs font-medium text-[#647068]">
            Pratinjau Workspace — Contoh Data Simulasi
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActive(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active === tab.id
                    ? "bg-[#5C7C67] text-white"
                    : "bg-[#F3EFEA] text-[#647068] hover:text-[#1F2421]"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {active === "overview" && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-[#FAF8F5] p-4 md:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[#647068]">Workspace Pasangan</p>
                <h4 className="font-display text-2xl font-semibold text-[#1F2421]">
                  Ahmad & Nadia
                </h4>
              </div>
              <Badge>H-120 Menuju Akad</Badge>
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span>Progres Persiapan Keseluruhan</span>
                <span className="text-[#476251]">68% (15/22 tugas selesai)</span>
              </div>
              <Progress value={68} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E8DFD3] bg-white p-3">
                <p className="text-[11px] text-[#647068]">Terpakai</p>
                <p className="mt-1 text-sm font-semibold">Rp 62.500.000</p>
              </div>
              <div className="rounded-xl border border-[#E8DFD3] bg-white p-3">
                <p className="text-[11px] text-[#647068]">Tabungan</p>
                <p className="mt-1 text-sm font-semibold">Rp 95.000.000</p>
              </div>
              <div className="rounded-xl border border-[#E8DFD3] bg-white p-3 col-span-2 sm:col-span-1">
                <p className="text-[11px] text-[#647068]">RSVP Hadir</p>
                <p className="mt-1 text-sm font-semibold">184 / 300 Tamu</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8DFD3] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Agenda Terdekat
            </p>
            <ul className="mt-3 space-y-2.5 text-xs">
              <li className="flex items-start gap-2 rounded-xl bg-[#FAF8F5] p-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5C7C67]" />
                <div>
                  <p className="font-medium text-[#1F2421]">Test Food Catering</p>
                  <p className="text-[#647068]">7 hari lagi · Bersama pasangan</p>
                </div>
              </li>
              <li className="flex items-start gap-2 rounded-xl bg-[#FAF8F5] p-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B08D57]" />
                <div>
                  <p className="font-medium text-[#1F2421]">Fitting Kebaya & Beskap</p>
                  <p className="text-[#647068]">18 hari lagi · Rumah Jahit Sekar</p>
                </div>
              </li>
              <li className="flex items-start gap-2 rounded-xl bg-[#FAF8F5] p-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#5C7C67]" />
                <div>
                  <p className="font-medium text-[#1F2421]">Daftar SIMKAH KUA</p>
                  <p className="text-[#647068]">40 hari lagi · Dokumen N1-N4</p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      )}

      {active === "budget" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-[#FAF8F5] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Kontrol Anggaran (IDR)
            </p>
            <p className="mt-1 font-display text-2xl font-semibold">
              Rp 180.000.000
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span>Venue & Gedung</span>
                  <span className="font-medium">Rp 15 jt / Rp 38 jt</span>
                </div>
                <Progress value={40} />
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span>Catering 600 Porsi</span>
                  <span className="font-medium">Rp 15 jt / Rp 52 jt</span>
                </div>
                <Progress value={29} />
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span>Mahar & Seserahan</span>
                  <span className="font-medium">Rp 4,5 jt / Rp 25 jt</span>
                </div>
                <Progress value={18} />
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E8DFD3] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Tabungan Berdua
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-[#476251]">
              Rp 95.000.000 terkumpul
            </p>
            <p className="mt-1 text-xs text-[#647068]">
              Target bulanan Rp 15.000.000 · Kontribusi tercatat per pasangan
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between rounded-xl bg-[#FAF8F5] px-3 py-2">
                <span>Ahmad Fauzi</span>
                <span className="font-semibold">Rp 55.000.000</span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF8F5] px-3 py-2">
                <span>Nadia Putri</span>
                <span className="font-semibold">Rp 40.000.000</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {active === "mahar" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-[#FAF8F5] p-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold">Mahar / Mas Kawin</h4>
              <Badge variant="gold">Siap & Terpantau</Badge>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#E8DFD3]">
                <div>
                  <p className="font-medium">Logam Mulia Antam 15 Gram</p>
                  <p className="text-[#647068]">Estimasi: Rp 22.500.000</p>
                </div>
                <Badge variant="warning">Proses</Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#E8DFD3]">
                <div>
                  <p className="font-medium">Seperangkat Alat Sholat</p>
                  <p className="text-[#647068]">Aktual: Rp 1.450.000</p>
                </div>
                <Badge variant="success">Dibeli</Badge>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-[#FAF8F5] p-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold">Seserahan / Hantaran</h4>
              <Badge>9 Box Rencana</Badge>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#E8DFD3]">
                <div>
                  <p className="font-medium">Mukena Silk & Sajadah</p>
                  <p className="text-[#647068]">Perlengkapan Ibadah</p>
                </div>
                <Badge variant="success">Sudah Dikemas</Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#E8DFD3]">
                <div>
                  <p className="font-medium">Paket Skincare & Kosmetik</p>
                  <p className="text-[#647068]">Skincare & Perawatan</p>
                </div>
                <Badge variant="secondary">Daftar Belanja</Badge>
              </div>
            </div>
          </div>
        </div>
      )}

      {active === "invitation" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-[#FAF8F5] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Undangan Digital Personal
            </p>
            <p className="mt-1 text-sm font-medium text-[#1F2421]">
              everafter.id/i/ahmad-nadia?guest=Bapak-Hendra
            </p>
            <p className="mt-2 text-xs text-[#647068]">
              Dilengkapi RSVP otomatis, QR Code check-in hari-H, peta lokasi Google Maps,
              amplop digital / QRIS, dan buku tamu.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E8DFD3] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Distribusi WhatsApp Click-to-Chat
            </p>
            <div className="mt-2 rounded-xl bg-[#EBF1EC] p-3 text-xs text-[#1F2421]">
              &ldquo;Kepada Yth. <strong>Bapak Hendra Wijaya</strong>, kami mengundang Anda
              pada pernikahan Ahmad &amp; Nadia...&rdquo;
            </div>
            <p className="mt-2 text-[11px] text-[#647068]">
              Lacak status: Disiapkan → Dibagikan → Dibuka Tamu → RSVP Terkirim.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
