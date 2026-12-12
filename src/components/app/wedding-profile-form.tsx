"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FileUploadField } from "@/components/ui/file-upload";

interface WeddingProfileData {
  partner1Name: string;
  partner2Name: string;
  partner1Phone: string | null;
  partner2Phone: string | null;
  partner1PhotoUrl: string | null;
  partner2PhotoUrl: string | null;
  weddingDate: string | null;
  akadDate: string | null;
  receptionDate: string | null;
  venueName: string | null;
  venueAddress: string | null;
  city: string | null;
  concept: string | null;
  theme: string | null;
  customs: string | null;
  registrationType: string;
  estimatedGuests: number;
}

function toInputDate(val: string | null): string {
  if (!val) return "";
  return val.slice(0, 10);
}

export function WeddingProfileForm({ initial }: { initial: WeddingProfileData }) {
  const router = useRouter();
  const [form, setForm] = useState({
    partner1Name: initial.partner1Name,
    partner2Name: initial.partner2Name,
    partner1Phone: initial.partner1Phone ?? "",
    partner2Phone: initial.partner2Phone ?? "",
    partner1PhotoUrl: initial.partner1PhotoUrl ?? "",
    partner2PhotoUrl: initial.partner2PhotoUrl ?? "",
    weddingDate: toInputDate(initial.weddingDate),
    akadDate: toInputDate(initial.akadDate),
    receptionDate: toInputDate(initial.receptionDate),
    venueName: initial.venueName ?? "",
    venueAddress: initial.venueAddress ?? "",
    city: initial.city ?? "",
    concept: initial.concept ?? "",
    theme: initial.theme ?? "",
    customs: initial.customs ?? "",
    registrationType: initial.registrationType || "KUA",
    estimatedGuests: String(initial.estimatedGuests || 200),
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/wedding-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          estimatedGuests: Number(form.estimatedGuests) || 200,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan profil.");
      toast.success("Profil pernikahan berhasil diperbarui.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Data Kedua Mempelai</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Nama Mempelai 1</Label>
            <Input
              required
              value={form.partner1Name}
              onChange={(e) => setForm({ ...form, partner1Name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Nama Mempelai 2</Label>
            <Input
              required
              value={form.partner2Name}
              onChange={(e) => setForm({ ...form, partner2Name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>No. WhatsApp Mempelai 1</Label>
            <Input
              value={form.partner1Phone}
              onChange={(e) => setForm({ ...form, partner1Phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>No. WhatsApp Mempelai 2</Label>
            <Input
              value={form.partner2Phone}
              onChange={(e) => setForm({ ...form, partner2Phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Foto Mempelai 1</Label>
            <FileUploadField
              module="PROFILE"
              value={form.partner1PhotoUrl}
              onChange={(url) => setForm({ ...form, partner1PhotoUrl: url })}
              label="Unggah Foto Mempelai 1"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Foto Mempelai 2</Label>
            <FileUploadField
              module="PROFILE"
              value={form.partner2PhotoUrl}
              onChange={(url) => setForm({ ...form, partner2PhotoUrl: url })}
              label="Unggah Foto Mempelai 2"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Jadwal, Lokasi &amp; Konsep</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Tanggal Utama Pernikahan</Label>
              <Input
                type="date"
                value={form.weddingDate}
                onChange={(e) => setForm({ ...form, weddingDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tanggal Akad / Pemberkatan</Label>
              <Input
                type="date"
                value={form.akadDate}
                onChange={(e) => setForm({ ...form, akadDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tanggal Resepsi</Label>
              <Input
                type="date"
                value={form.receptionDate}
                onChange={(e) => setForm({ ...form, receptionDate: e.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nama Venue / Gedung</Label>
              <Input
                value={form.venueName}
                onChange={(e) => setForm({ ...form, venueName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kota</Label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Alamat Lengkap Venue</Label>
            <Textarea
              value={form.venueAddress}
              onChange={(e) => setForm({ ...form, venueAddress: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Konsep Pernikahan</Label>
              <Input
                value={form.concept}
                onChange={(e) => setForm({ ...form, concept: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tema &amp; Palet Warna</Label>
              <Input
                value={form.theme}
                onChange={(e) => setForm({ ...form, theme: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Adat Tradisional</Label>
              <Input
                value={form.customs}
                onChange={(e) => setForm({ ...form, customs: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Estimasi Jumlah Tamu</Label>
              <Input
                type="number"
                min={1}
                value={form.estimatedGuests}
                onChange={(e) => setForm({ ...form, estimatedGuests: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Kategori Pencatatan Sipil / Agama</Label>
            <Select
              value={form.registrationType}
              onChange={(e) => setForm({ ...form, registrationType: e.target.value })}
            >
              <option value="KUA">KUA (Pernikahan Muslim)</option>
              <option value="DUKCAPIL">Dukcapil (Pernikahan Non-Muslim)</option>
              <option value="OTHER">Lainnya</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" isLoading={saving}>
          Simpan Perubahan Profil
        </Button>
      </div>
    </form>
  );
}
