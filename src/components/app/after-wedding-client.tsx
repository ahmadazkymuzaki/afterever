"use client";

import { useState } from "react";
import { jsPDF } from "jspdf";
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  MessageCircle,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatDateID, formatIDR } from "@/lib/utils";

export function AfterWeddingClient({
  summary,
}: {
  summary: {
    coupleLabel: string;
    weddingDate: string | null;
    venueName: string | null;
    isArchived: boolean;
    thankYouTemplate: string;
    totalBudget: number;
    actualExpense: number;
    totalSavings: number;
    completedTasks: number;
    totalTasks: number;
    totalGuests: number;
    attendingGuests: number;
    checkedInGuests: number;
    vendors: { name: string; category: string; paidAmount: number; status: string }[];
    categoryExpenses: { name: string; planned: number; actual: number }[];
    photos: { id: string; url: string; caption: string | null }[];
  };
}) {
  const [thankYou, setThankYou] = useState(summary.thankYouTemplate);
  const [isArchived, setIsArchived] = useState(summary.isArchived);
  const [saving, setSaving] = useState(false);

  async function saveArchive(nextArchived?: boolean) {
    setSaving(true);
    try {
      const res = await fetch("/api/after-wedding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thankYouTemplate: thankYou,
          isArchived: nextArchived !== undefined ? nextArchived : isArchived,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Arsip pasca-nikah disimpan.");
    } catch {
      toast.error("Gagal menyimpan arsip.");
    } finally {
      setSaving(false);
    }
  }

  function exportJsonArchive() {
    const blob = new Blob([JSON.stringify(summary, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `everafter-arsip-pernikahan.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportFinalPdf() {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Arsip Laporan Pernikahan — ${summary.coupleLabel}`, 14, 18);
    doc.setFontSize(10);
    doc.text(
      `Tanggal: ${summary.weddingDate ? formatDateID(summary.weddingDate) : "-"} | Venue: ${summary.venueName || "-"}`,
      14,
      26
    );
    doc.text(`Total Anggaran: ${formatIDR(summary.totalBudget)}`, 14, 34);
    doc.text(`Pengeluaran Aktual: ${formatIDR(summary.actualExpense)}`, 14, 40);
    doc.text(`Total Tabungan: ${formatIDR(summary.totalSavings)}`, 14, 46);
    doc.text(
      `Tamu: ${summary.attendingGuests} RSVP Hadir / ${summary.checkedInGuests} Check-in`,
      14,
      52
    );

    let y = 64;
    doc.setFontSize(11);
    doc.text("Ringkasan Pengeluaran Kategori:", 14, y);
    y += 7;
    doc.setFontSize(9);
    for (const c of summary.categoryExpenses) {
      if (c.actual === 0 && c.planned === 0) continue;
      doc.text(
        `${c.name}: Rencana ${formatIDR(c.planned)} | Aktual ${formatIDR(c.actual)}`,
        14,
        y
      );
      y += 6;
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
    }
    doc.save("arsip-akhir-pernikahan.pdf");
  }

  return (
    <div className="space-y-6">
      <Card className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Switch
            checked={isArchived}
            onCheckedChange={(v) => {
              setIsArchived(v);
              void saveArchive(v);
            }}
          />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Status Arsip Pernikahan</span>
              <Badge variant={isArchived ? "success" : "secondary"}>
                {isArchived ? "Diarsipkan (Selesai)" : "Aktif Perencanaan"}
              </Badge>
            </div>
            <p className="text-xs text-[#647068]">
              {summary.coupleLabel} ·{" "}
              {summary.weddingDate ? formatDateID(summary.weddingDate) : "-"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportJsonArchive}>
            <Download className="h-4 w-4" />
            Ekspor Data JSON
          </Button>
          <Button size="sm" onClick={exportFinalPdf}>
            <FileText className="h-4 w-4" />
            Ekspor Laporan Akhir PDF
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pengeluaran Akhir"
          value={formatIDR(summary.actualExpense)}
          hint={`Dari budget ${formatIDR(summary.totalBudget)}`}
          icon={Wallet}
          accent="sage"
        />
        <StatCard
          label="Checklist Tuntas"
          value={`${summary.completedTasks} / ${summary.totalTasks}`}
          hint="Tugas persiapan"
          icon={CheckCircle2}
          accent="sage"
        />
        <StatCard
          label="Kehadiran Tamu"
          value={`${summary.checkedInGuests} Check-in`}
          hint={`${summary.attendingGuests} konfirmasi RSVP hadir`}
          icon={Users}
          accent="gold"
        />
        <StatCard
          label="Vendor Terlibat"
          value={`${summary.vendors.length} Vendor`}
          hint="Tersimpan di arsip"
          icon={Store}
          accent="neutral"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Vendor Archive */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Arsip Vendor Pernikahan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {summary.vendors.length === 0 ? (
              <p className="text-sm text-[#647068]">Belum ada vendor tercatat.</p>
            ) : (
              summary.vendors.map((v) => (
                <div
                  key={v.name}
                  className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-4 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium">{v.name}</p>
                    <p className="text-xs text-[#647068]">
                      {v.category} · {v.status}
                    </p>
                  </div>
                  <span className="font-semibold">{formatIDR(v.paidAmount)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Thank you message template */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Template Ucapan Terima Kasih Tamu
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              rows={5}
              value={thankYou}
              onChange={(e) => setThankYou(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                isLoading={saving}
                onClick={() => saveArchive()}
              >
                <Archive className="h-4 w-4" />
                Simpan Template
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(thankYou);
                  toast.success("Ucapan terima kasih disalin.");
                }}
              >
                <Copy className="h-4 w-4" />
                Salin Teks
              </Button>
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(thankYou)}`}
                target="_blank"
                rel="noreferrer"
              >
                <Button variant="outline" size="sm">
                  <MessageCircle className="h-4 w-4" />
                  Bagikan via WhatsApp
                </Button>
              </a>
            </div>
          </CardContent>
        </Card>
      </div>

      {summary.photos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cuplikan Galeri Pernikahan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-4">
            {summary.photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={p.id}
                src={p.url}
                alt={p.caption ?? "Galeri"}
                className="h-36 w-full rounded-xl object-cover"
              />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
