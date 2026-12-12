"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Check,
  Crown,
  HeartHandshake,
  Upload,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { formatIDR } from "@/lib/utils";

interface OnboardingPlan {
  id: string;
  code: string;
  tier: string;
  name: string;
  description: string | null;
  priceIdr: number;
  billingInterval: string;
  isPopular: boolean;
}

const STEPS = [
  { id: 1, title: "Pasangan", icon: Users },
  { id: 2, title: "Jadwal", icon: CalendarHeart },
  { id: 3, title: "Konsep", icon: HeartHandshake },
  { id: 4, title: "Anggaran", icon: Wallet },
  { id: 5, title: "Paket", icon: Crown },
];

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPlan = searchParams.get("plan") || "FREE";
  const initialTemplateCode = searchParams.get("template") || "";

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1
  const [partner1Name, setPartner1Name] = useState("");
  const [partner2Name, setPartner2Name] = useState("");
  const [partner1Phone, setPartner1Phone] = useState("");
  const [partner2Phone, setPartner2Phone] = useState("");
  const [partner1File, setPartner1File] = useState<File | null>(null);
  const [partner2File, setPartner2File] = useState<File | null>(null);

  // Step 2
  const [weddingDate, setWeddingDate] = useState("");
  const [akadDate, setAkadDate] = useState("");
  const [receptionDate, setReceptionDate] = useState("");
  const [venueName, setVenueName] = useState("");
  const [city, setCity] = useState("");

  // Step 3
  const [concept, setConcept] = useState("Intimate & Hangat");
  const [theme, setTheme] = useState("Minimalist Sage & Ivory");
  const [customs, setCustoms] = useState("");
  const [registrationType, setRegistrationType] = useState<"KUA" | "DUKCAPIL" | "OTHER">("KUA");
  const [estimatedGuests, setEstimatedGuests] = useState("250");

  // Step 4
  const [totalBudget, setTotalBudget] = useState("150000000");
  const [currentSavings, setCurrentSavings] = useState("45000000");
  const [monthlySavingsTarget, setMonthlySavingsTarget] = useState("10000000");

  // Step 5
  const [partnerEmail, setPartnerEmail] = useState("");
  const [selectedPlanCode, setSelectedPlanCode] = useState(initialPlan);
  const [plans, setPlans] = useState<OnboardingPlan[]>([]);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.plans)) {
          setPlans(d.plans);
        }
      })
      .catch(() => {});
  }, []);

  function nextStep() {
    if (step === 1 && (!partner1Name.trim() || !partner2Name.trim())) {
      toast.error("Mohon isi nama kedua mempelai terlebih dahulu.");
      return;
    }
    setStep((s) => Math.min(5, s + 1));
  }

  async function uploadPhotoIfPresent(file: File | null): Promise<string> {
    if (!file) return "";
    const fd = new FormData();
    fd.append("file", file);
    fd.append("module", "PROFILE");
    fd.append("isPublic", "false");
    const res = await fetch("/api/files/upload", { method: "POST", body: fd });
    if (!res.ok) return "";
    const data = await res.json();
    return data.url || "";
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    if (!partner1Name.trim() || !partner2Name.trim()) {
      toast.error("Nama kedua mempelai wajib diisi.");
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partner1Name,
          partner2Name,
          partner1Phone,
          partner2Phone,
          weddingDate,
          akadDate: akadDate || weddingDate,
          receptionDate: receptionDate || weddingDate,
          venueName,
          city,
          concept,
          theme,
          customs,
          registrationType,
          estimatedGuests: Number(estimatedGuests) || 200,
          totalBudget: Number(totalBudget) || 0,
          currentSavings: Number(currentSavings) || 0,
          monthlySavingsTarget: Number(monthlySavingsTarget) || 0,
          partnerEmail: partnerEmail.trim(),
          selectedPlanCode,
          selectedTemplateCode: initialTemplateCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan onboarding.");
      }

      // Upload profile photos into newly created private workspace if selected
      if (partner1File || partner2File) {
        const [p1Url, p2Url] = await Promise.all([
          uploadPhotoIfPresent(partner1File),
          uploadPhotoIfPresent(partner2File),
        ]);
        if (p1Url || p2Url) {
          await fetch("/api/wedding-profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              partner1Name,
              partner2Name,
              partner1Phone,
              partner2Phone,
              partner1PhotoUrl: p1Url || null,
              partner2PhotoUrl: p2Url || null,
              weddingDate: weddingDate || null,
              akadDate: (akadDate || weddingDate) || null,
              receptionDate: (receptionDate || weddingDate) || null,
              venueName: venueName || null,
              city: city || null,
              concept: concept || null,
              theme: theme || null,
              customs: customs || null,
              registrationType,
              estimatedGuests: Number(estimatedGuests) || 200,
            }),
          });
        }
      }

      toast.success("Workspace pernikahan berhasil disiapkan!");
      router.push(data.redirectTo || "/app/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memproses onboarding.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5C7C67] text-white">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#1F2421] sm:text-4xl">
            Siapkan Workspace Pernikahan Anda
          </h1>
          <p className="mt-1.5 text-sm text-[#647068]">
            Kami akan otomatis menyiapkan checklist, kategori anggaran, berkas nikah,
            serta dashboard pribadi untuk Anda berdua.
          </p>
        </div>

        {/* Stepper */}
        <div className="mb-6">
          <div className="mb-2 flex justify-between text-xs font-medium text-[#647068]">
            <span>Langkah {step} dari 5</span>
            <span>{STEPS[step - 1]?.title}</span>
          </div>
          <Progress value={(step / 5) * 100} />
          <div className="mt-3 grid grid-cols-5 gap-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const done = step > s.id;
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id < step || (partner1Name.trim() && partner2Name.trim())) {
                      setStep(s.id);
                    }
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-[#5C7C67] bg-[#EBF1EC] text-[#476251]"
                      : done
                        ? "border-[#D4E2D7] bg-white text-[#5C7C67]"
                        : "border-[#E8DFD3] bg-white/70 text-[#647068]"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{s.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleFinish}
          className="rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-sm sm:p-8"
        >
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[#1F2421]">
                  Informasi Kedua Mempelai
                </h2>
                <p className="text-xs text-[#647068]">
                  Nomor kontak dan foto bersifat opsional dan dapat diubah kapan saja.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Nama Mempelai 1 *</Label>
                  <Input
                    required
                    placeholder="Contoh: Ahmad Fauzi"
                    value={partner1Name}
                    onChange={(e) => setPartner1Name(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nama Mempelai 2 *</Label>
                  <Input
                    required
                    placeholder="Contoh: Nadia Putri"
                    value={partner2Name}
                    onChange={(e) => setPartner2Name(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>WhatsApp Mempelai 1 (Opsional)</Label>
                  <Input
                    placeholder="0812xxxxxxxx"
                    value={partner1Phone}
                    onChange={(e) => setPartner1Phone(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>WhatsApp Mempelai 2 (Opsional)</Label>
                  <Input
                    placeholder="0812xxxxxxxx"
                    value={partner2Phone}
                    onChange={(e) => setPartner2Phone(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Foto Mempelai 1 (Opsional)</Label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#DFD5C7] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#647068] hover:border-[#5C7C67]">
                    <Upload className="h-4 w-4 text-[#5C7C67]" />
                    <span className="truncate">
                      {partner1File ? partner1File.name : "Pilih foto JPG/PNG"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => setPartner1File(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
                <div className="space-y-1.5">
                  <Label>Foto Mempelai 2 (Opsional)</Label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#DFD5C7] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#647068] hover:border-[#5C7C67]">
                    <Upload className="h-4 w-4 text-[#5C7C67]" />
                    <span className="truncate">
                      {partner2File ? partner2File.name : "Pilih foto JPG/PNG"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => setPartner2File(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[#1F2421]">
                  Tanggal &amp; Lokasi Pernikahan
                </h2>
                <p className="text-xs text-[#647068]">
                  Tanggal pernikahan digunakan untuk menyusun jadwal milestone dan
                  checklist otomatis. Boleh dilewati jika belum final.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Rencana Tanggal Utama</Label>
                  <Input
                    type="date"
                    value={weddingDate}
                    onChange={(e) => setWeddingDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tanggal Akad / Pemberkatan</Label>
                  <Input
                    type="date"
                    value={akadDate}
                    onChange={(e) => setAkadDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tanggal Resepsi</Label>
                  <Input
                    type="date"
                    value={receptionDate}
                    onChange={(e) => setReceptionDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Lokasi / Venue (Opsional)</Label>
                  <Input
                    placeholder="Contoh: Pendopo Kemang / Hotel / Rumah"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Kota (Opsional)</Label>
                  <Input
                    placeholder="Contoh: Jakarta Selatan"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[#1F2421]">
                  Konsep, Adat &amp; Pencatatan Nikah
                </h2>
                <p className="text-xs text-[#647068]">
                  Memengaruhi daftar dokumen resmi yang kami siapkan untuk Anda.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Konsep Acara</Label>
                  <Input
                    placeholder="Intimate Garden / Ballroom"
                    value={concept}
                    onChange={(e) => setConcept(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tema &amp; Warna</Label>
                  <Input
                    placeholder="Sage & Ivory"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Adat Tradisional (Opsional)</Label>
                  <Input
                    placeholder="Jawa / Sunda / Minang / Nasional"
                    value={customs}
                    onChange={(e) => setCustoms(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Estimasi Jumlah Tamu</Label>
                  <Input
                    type="number"
                    min={10}
                    max={10000}
                    value={estimatedGuests}
                    onChange={(e) => setEstimatedGuests(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Kategori Pencatatan Pernikahan</Label>
                <Select
                  value={registrationType}
                  onChange={(e) =>
                    setRegistrationType(e.target.value as "KUA" | "DUKCAPIL" | "OTHER")
                  }
                >
                  <option value="KUA">Pernikahan Muslim (KUA / SIMKAH)</option>
                  <option value="DUKCAPIL">
                    Pernikahan Non-Muslim (Catatan Sipil / Dukcapil)
                  </option>
                  <option value="OTHER">Lainnya / Penyesuaian Khusus</option>
                </Select>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[#1F2421]">
                  Rencana Keuangan &amp; Tabungan (IDR)
                </h2>
                <p className="text-xs text-[#647068]">
                  Seluruh nominal dalam Rupiah bulat dan dapat disesuaikan kembali kapan
                  saja.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Total Estimasi Anggaran (IDR)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={500000}
                    value={totalBudget}
                    onChange={(e) => setTotalBudget(e.target.value)}
                  />
                  <p className="text-xs text-[#5C7C67]">
                    Terbaca: {formatIDR(Number(totalBudget) || 0)}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Tabungan Terkumpul Saat Ini (IDR)</Label>
                    <Input
                      type="number"
                      min={0}
                      step={500000}
                      value={currentSavings}
                      onChange={(e) => setCurrentSavings(e.target.value)}
                    />
                    <p className="text-xs text-[#647068]">
                      {formatIDR(Number(currentSavings) || 0)}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Target Tabungan per Bulan (IDR)</Label>
                    <Input
                      type="number"
                      min={0}
                      step={250000}
                      value={monthlySavingsTarget}
                      onChange={(e) => setMonthlySavingsTarget(e.target.value)}
                    />
                    <p className="text-xs text-[#647068]">
                      {formatIDR(Number(monthlySavingsTarget) || 0)} / bulan
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[#1F2421]">
                  Undang Pasangan &amp; Pilih Paket Langganan
                </h2>
                <p className="text-xs text-[#647068]">
                  Anda dapat memulai secara gratis atau langsung memilih paket Premium/Lifetime untuk membuka fitur lengkap.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="partnerEmail">Email Pasangan (Opsional)</Label>
                <Input
                  id="partnerEmail"
                  type="email"
                  placeholder="pasangan@email.com — dapat juga diundang nanti di Pengaturan"
                  value={partnerEmail}
                  onChange={(e) => setPartnerEmail(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Pilih Paket Langganan</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {plans.map((p) => {
                    const active = selectedPlanCode === p.code;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlanCode(p.code)}
                        className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                          active
                            ? "border-[#5C7C67] bg-[#EBF1EC]/70 ring-1 ring-[#5C7C67]"
                            : "border-[#E8DFD3] bg-[#FAF8F5] hover:border-[#5C7C67]/60"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#1F2421]">
                            {p.name}
                          </span>
                          {p.isPopular && (
                            <span className="rounded-full bg-[#5C7C67] px-2 py-0.5 text-[10px] font-semibold text-white">
                              Populer
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-display text-xl font-semibold text-[#476251]">
                          {p.priceIdr === 0 ? "Gratis" : formatIDR(p.priceIdr)}
                          {p.priceIdr > 0 && (
                            <span className="font-sans text-xs font-normal text-[#647068]">
                              {p.billingInterval === "MONTHLY"
                                ? " / bulan"
                                : p.billingInterval === "YEARLY"
                                  ? " / tahun"
                                  : " sekali bayar"}
                            </span>
                          )}
                        </p>
                        {p.description && (
                          <p className="mt-1 text-xs text-[#647068] line-clamp-2">
                            {p.description}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-[#EFEAE2] pt-5">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                Kembali
              </Button>
            ) : (
              <div />
            )}

            {step < 5 ? (
              <Button type="button" onClick={nextStep}>
                Lanjutkan
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="submit" isLoading={submitting}>
                Buat Workspace Pernikahan
                <Check className="h-4 w-4" />
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF8F5]" />}>
      <OnboardingContent />
    </Suspense>
  );
}
