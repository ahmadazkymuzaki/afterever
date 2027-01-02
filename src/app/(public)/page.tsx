import Link from "next/link";
import {
  ArrowRight,
  CalendarHeart,
  Check,
  CheckSquare,
  Crown,
  FileCheck2,
  Gem,
  Gift,
  HeartHandshake,
  LayoutGrid,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X as XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardPreview } from "@/components/public/dashboard-preview";
import { TemplateThumbnail } from "@/components/invitations/template-thumbnail";
import { getTemplateDemoMap } from "@/lib/invitations/template-demo-service";
import { resolveTemplateDemoMedia } from "@/lib/invitations/template-demo-types";
import { INVITATION_TEMPLATES, TEMPLATE_CATEGORIES } from "@/lib/invitations/templates-registry";
import { FaqAccordion, type FaqItem } from "@/components/public/faq-accordion";
import { prisma } from "@/lib/prisma";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";
import { formatIDR } from "@/lib/utils";
import { RevealGroup } from "@/components/motion/reveal";
import { SectionBackdrop } from "@/components/motion/section-backdrop";
import { ParallaxImage } from "@/components/motion/parallax-image";
import { ScrollProgressLine } from "@/components/motion/scroll-progress-line";
import { DepthRise } from "@/components/public/landing-motion";

const TEMPLATE_COUNT = INVITATION_TEMPLATES.length;
const CATEGORY_COUNT = TEMPLATE_CATEGORIES.length;
/** Largest showcase cards: templates that ship a real hero photograph. */
const FEATURED_TEMPLATES = INVITATION_TEMPLATES.filter((t) => t.heroPhotoUrl).slice(0, 3);

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: Wallet,
    title: "Anggaran & Tabungan Berdua",
    desc: "Pantau total budget IDR, DP & cicilan vendor, kontribusi tabungan masing-masing pasangan, hingga peringatan over-budget.",
  },
  {
    icon: Gem,
    title: "Manajemen Mahar & Seserahan",
    desc: "Catat emas gram, uang tunai, perlengkapan sholat, hingga daftar belanja & status pengemasan box hantaran.",
  },
  {
    icon: CheckSquare,
    title: "Checklist & Timeline Pintar",
    desc: "Checklist otomatis berdasarkan tanggal akad/resepsi dalam tampilan daftar, Kanban, dan kalender interaktif.",
  },
  {
    icon: Sparkles,
    title: "Undangan Digital & RSVP",
    desc: "Bangun website undangan elegan dengan link personal per tamu, Google Maps, galeri prewedding, amplop digital, dan buku tamu.",
  },
  {
    icon: MessageCircle,
    title: "Distribusi WhatsApp Personal",
    desc: "Buat pesan otomatis dengan nama tamu & tautan undangan unik, lalu kirim via WhatsApp Click-to-Chat dengan pelacakan status.",
  },
  {
    icon: QrCode,
    title: "Tamu, Denah Duduk & QR Check-in",
    desc: "Kelola daftar tamu, impor CSV, atur meja resepsi drag-and-drop, dan scan QR check-in tamu langsung dari ponsel.",
  },
  {
    icon: FileCheck2,
    title: "Dokumen KUA & Dukcapil",
    desc: "Checklist terstruktur syarat nikah N1-N4, SIMKAH KUA, atau pencatatan Dukcapil lengkap dengan penyimpanan file privat.",
  },
  {
    icon: LayoutGrid,
    title: "Busana, Cincin, Rundown & Arsip",
    desc: "Kelola jadwal fitting, ukuran cincin & ukiran, moodboard inspirasi, rundown hari-H PDF, hingga arsip pasca-nikah.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Daftar & Verifikasi Akun",
    desc: "Buat akun pribadi, verifikasi email, lalu lengkapi onboarding pernikahan dan undang pasangan Anda.",
  },
  {
    num: "02",
    title: "Pilih Paket Sesuai Kebutuhan",
    desc: "Mulai dari paket Gratis atau langsung aktifkan Premium/Lifetime melalui QRIS, Virtual Account, maupun e-wallet.",
  },
  {
    num: "03",
    title: "Kelola Persiapan & Keuangan",
    desc: "Pantau checklist, bayar vendor, siapkan mahar dan seserahan—semua transaksi otomatis sinkron ke laporan budget.",
  },
  {
    num: "04",
    title: "Sebar Undangan & Hari-H Lancar",
    desc: "Publikasikan undangan digital, kirim via WhatsApp, terima RSVP, atur tempat duduk, dan check-in QR di hari bahagia.",
  },
];

const SAMPLE_TESTIMONIALS = [
  {
    couple: "Azky & Izza — Jakarta (Contoh Testimoni)",
    quote:
      "Akhirnya tidak ada lagi spreadsheet terpisah. Saya dan pasangan bisa memantau DP vendor, daftar seserahan, sampai berkas KUA di satu tempat yang rapi.",
  },
  {
    couple: "Pasangan EverAfter — Bandung (Contoh Testimoni)",
    quote:
      "Fitur undangan digital sekaligus WhatsApp Click-to-Chat personalnya sangat menghemat waktu saat mengundang 350 tamu keluarga dan sahabat.",
  },
  {
    couple: "Pasangan EverAfter — Surabaya (Contoh Testimoni)",
    quote:
      "Pembagian tabungan berdua dan tracker mahar membuat persiapan finansial terasa jauh lebih tenang dan transparan sebelum akad.",
  },
];

const LANDING_FAQS: FaqItem[] = [
  {
    question: "Apakah kedua pasangan bisa mengakses satu workspace dengan akun terpisah?",
    answer:
      "Ya. Pembuat workspace bertindak sebagai Owner dan dapat mengundang pasangannya via email. Setelah menerima undangan, pasangan berperan sebagai Partner dengan akun login terpisah namun data pernikahan tersinkron penuh.",
  },
  {
    question: "Apakah EverAfter ini vendor marketplace atau portal Wedding Organizer?",
    answer:
      "Bukan. EverAfter adalah workspace perencanaan pernikahan privat khusus untuk pasangan calon pengantin. Anda mencatat vendor pilihan Anda sendiri secara privat tanpa gangguan iklan marketplace.",
  },
  {
    question: "Apakah data dokumen pribadi dan keuangan kami aman?",
    answer:
      "Semua data privat terisolasi per workspace dengan verifikasi keanggotaan di sisi server. Dokumen KTP/KK/N1-N4 dan kontrak vendor disimpan di penyimpanan privat yang hanya bisa diakses anggota workspace.",
  },
  {
    question: "Bagaimana cara kerja pengiriman undangan WhatsApp?",
    answer:
      "EverAfter menyiapkan template pesan formal/kasual dengan variabel nama tamu dan tautan undangan unik, lalu membuka WhatsApp Click-to-Chat resmi agar Anda mengirim langsung dari WhatsApp Anda. Tersedia juga integrasi WhatsApp Business Cloud API untuk paket Premium.",
  },
  {
    question: "Apakah bisa memulai gratis dan bagaimana jika paket Premium berakhir?",
    answer:
      "Ya. Anda dapat langsung memulai dengan paket Gratis dan upgrade kapan saja melalui TriPay menggunakan QRIS, Virtual Account, DANA, OVO, ShopeePay, Alfamart, atau Indomaret yang aktif. Jika paket Premium berakhir, seluruh data Anda tetap tersimpan aman dan tidak pernah dihapus—Anda hanya kembali ke hak akses paket Gratis hingga diperpanjang.",
  },
];

export default async function LandingPage() {
  await ensureDefaultPlansAndSettings();
  const [plans, demoMap] = await Promise.all([
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      include: { entitlements: { orderBy: { featureKey: "asc" } } },
      orderBy: { sortOrder: "asc" },
    }),
    getTemplateDemoMap(),
  ]);
  const heroBackdropSrc = demoMap.global.coverImageUrl || null;
  const ctaBackdropSrc =
    demoMap.global.gallery[0]?.url || demoMap.global.coverImageUrl || null;

  const comparisonFeatures = Array.from(
    new Map(
      plans.flatMap((p) =>
        p.entitlements.map((e) => [
          e.featureKey,
          e.label || e.featureKey,
        ])
      )
    ).entries()
  );

  return (
    <div>
      {/* Hero Section */}
      <section className="relative isolate overflow-hidden border-b border-[#E8DFD3]/70 bg-[#FAF8F5] pt-14 pb-16 sm:pt-20 sm:pb-24">
        <SectionBackdrop src={heroBackdropSrc} bg="#FAF8F5" text="#1F2421" accent="#B08D57" dim={0.6} minVeil={0.84} priority />
        <div className="relative z-[1] mx-auto max-w-6xl px-4 sm:px-6">
          <RevealGroup className="mx-auto max-w-3xl text-center">
            <Badge data-rv="fade" className="mb-5 px-3.5 py-1 text-xs">
              <HeartHandshake className="h-3.5 w-3.5" />
              Workspace Persiapan Pernikahan untuk Pasangan Indonesia
            </Badge>
            <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[#1F2421] sm:text-6xl">
              <span className="sr-only">Your Wedding, Beautifully Planned.</span>
              <span aria-hidden="true">
                <span data-rv="word">Your</span> <span data-rv="word">Wedding,</span>{" "}
                <span className="italic text-[#5C7C67]">
                  <span data-rv="word">Beautifully</span> <span data-rv="word">Planned.</span>
                </span>
              </span>
            </h1>
            <p data-rv="block" className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#647068] sm:text-lg">
              Satu ruang kerja privat untuk Anda dan pasangan mengelola seluruh
              perjalanan pernikahan—dari tabungan, anggaran IDR, mahar, seserahan,
              vendor, berkas KUA/Dukcapil, hingga undangan digital dan check-in hari-H.
            </p>
            <div data-rv="block" className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto">
                  Mulai Rencanakan
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/templates" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Jelajahi {TEMPLATE_COUNT} Template
                </Button>
              </Link>
            </div>
            {process.env.NODE_ENV !== "production" && (
              <p className="mt-4 text-xs text-[#647068]">
                Sudah punya akun demo lokal? Masuk dengan{" "}
                <code className="rounded bg-[#EFEAE2] px-1.5 py-0.5 text-[#1F2421]">
                  ahmad@everafter.id
                </code>{" "}
                /{" "}
                <code className="rounded bg-[#EFEAE2] px-1.5 py-0.5 text-[#1F2421]">
                  Password123!
                </code>
              </p>
            )}
          </RevealGroup>

          {/* Interactive Dashboard Preview */}
          <RevealGroup className="mt-12 sm:mt-16">
            <DepthRise>
              <div data-rv="scale">
                <DashboardPreview />
              </div>
            </DepthRise>
          </RevealGroup>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="fitur" className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="secondary">Modul Terintegrasi</Badge>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[#1F2421] sm:text-4xl">
              Semua Kebutuhan Persiapan Nikah dalam Satu Tempat
            </h2>
            <p className="mt-3 text-sm text-[#647068] sm:text-base">
              Dirancang khusus mengikuti alur persiapan pernikahan di Indonesia, saling
              terhubung tanpa pencatatan ganda.
            </p>
          </div>

          <RevealGroup className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  data-rv="block"
                  className="rounded-2xl border border-[#E8DFD3] bg-white p-6 transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF1EC] text-[#476251]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#1F2421]">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#647068]">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </RevealGroup>
        </div>
      </section>

      {/* Public Digital Invitation Showcase (Curated from 100 Templates across 20 Categories) */}
      <section className="border-t border-[#E8DFD3] bg-[#F6F2EC] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="gold">{TEMPLATE_COUNT} Template Interaktif &bull; {CATEGORY_COUNT} Kategori &bull; Edisi Adventure &amp; Nature</Badge>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[#1F2421] sm:text-4xl">
              Explore Our Wedding Invitation Designs
            </h2>
            <p className="mt-3 text-sm text-[#647068] sm:text-base">
              Find the perfect design for your unforgettable day. Pilih dari {TEMPLATE_COUNT} template mewah, Adventure &amp; Nature Nusantara berfoto autentik, adat Indonesia, Islami, editorial, hingga pengalaman interaktif.
            </p>
          </div>

          {/* Large live previews with real photography */}
          <RevealGroup className="mt-10 grid gap-5 lg:grid-cols-3 lg:grid-rows-2">
            {FEATURED_TEMPLATES.map((t, i) => (
              <Link
                key={t.code}
                href={`/demo/${t.code}`}
                data-rv="image"
                className={`group relative block overflow-hidden rounded-3xl border border-[#E8DFD3] bg-[#1F2421] shadow-[0_24px_60px_-34px_rgba(31,36,33,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C7C67]/60 ${
                  i === 0 ? "lg:col-span-2 lg:row-span-2" : ""
                }`}
              >
                <ParallaxImage
                  src={resolveTemplateDemoMedia(t, demoMap).coverImageUrl}
                  alt={`Pratinjau template ${t.name}`}
                  sizes={i === 0 ? "(min-width: 1024px) 760px, 100vw" : "(min-width: 1024px) 370px, 100vw"}
                  className={i === 0 ? "h-[340px] sm:h-[460px] lg:h-full lg:min-h-[520px]" : "h-[240px] lg:h-full lg:min-h-[250px]"}
                  imgClassName="transition-transform duration-[1400ms] ease-out group-hover:scale-[1.04]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141816]/85 via-[#141816]/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-white">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#E9D6B0]">{t.categoryLabel}</p>
                  <p className={`mt-1 font-display font-semibold leading-tight ${i === 0 ? "text-3xl sm:text-4xl" : "text-2xl"}`}>{t.name}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-white/90 transition-colors group-hover:text-white">
                    Lihat Live Demo <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </RevealGroup>

          <RevealGroup className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {TEMPLATE_CATEGORIES.slice(-1)
              .concat(TEMPLATE_CATEGORIES.slice(10, 15))
              .concat(TEMPLATE_CATEGORIES.slice(0, 4))
              .map((cat) => {
              const flagship = INVITATION_TEMPLATES.find((t) => t.categoryId === cat.id);
              if (!flagship) return null;
              return (
                <div
                  key={flagship.code}
                  data-rv="block"
                  className="group flex flex-col justify-between rounded-2xl border border-[#E8DFD3] bg-white p-3.5 shadow-xs transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <TemplateThumbnail template={flagship} demoMap={demoMap} />
                    <div className="mt-3 flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-semibold text-[#1F2421]">
                        {flagship.name}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          flagship.isPremium
                            ? "bg-[#FBF3E2] text-[#8E6A2C]"
                            : "bg-[#EBF1EC] text-[#476251]"
                        }`}
                      >
                        {flagship.isPremium ? "Premium" : "Gratis"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#647068]">
                      {cat.label}
                    </p>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    <Link
                      href={`/demo/${flagship.code}`}
                      className="inline-flex items-center justify-center rounded-xl border border-[#E8DFD3] px-2 py-1.5 text-[11px] font-semibold text-[#1F2421] hover:bg-[#FAF8F5]"
                    >
                      Live Demo
                    </Link>
                    <Link
                      href={`/register?template=${encodeURIComponent(flagship.code)}`}
                      className="inline-flex items-center justify-center rounded-xl bg-[#5C7C67] px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-[#476251]"
                    >
                      Gunakan
                    </Link>
                  </div>
                </div>
              );
            })}
          </RevealGroup>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/templates" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto">
                Explore All Templates ({TEMPLATE_COUNT})
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/demo/interactive-village" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">
                Try Live Demo Interaktif
              </Button>
            </Link>
            <Link href="/register" className="w-full sm:w-auto">
              <Button variant="ghost" size="lg" className="w-full sm:w-auto">
                Create Your Invitation
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-[#E8DFD3] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge>Cara Kerja</Badge>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[#1F2421] sm:text-4xl">
              Dari Rencana Awal hingga Pelaminan
            </h2>
          </div>

          {/* Progress fills as the steps scroll past */}
          <div className="relative mt-12 hidden h-px md:block">
            <ScrollProgressLine color="#5C7C67" orientation="horizontal" trackOpacity={0.15} className="absolute inset-0" />
          </div>
          <RevealGroup className="relative mt-6 grid gap-6 pl-6 md:mt-8 md:grid-cols-4 md:pl-0">
            <ScrollProgressLine color="#5C7C67" trackOpacity={0.15} className="absolute left-1.5 top-2 bottom-2 w-px md:hidden" />
            {STEPS.map((step) => (
              <div
                key={step.num}
                data-rv="block"
                className="rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-6"
              >
                <span className="font-display text-3xl font-semibold text-[#5C7C67]">
                  {step.num}
                </span>
                <h3 className="mt-3 text-base font-semibold text-[#1F2421]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#647068]">
                  {step.desc}
                </p>
              </div>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* Benefits */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <Badge variant="gold">Kenapa EverAfter</Badge>
              <h2 className="mt-3 font-display text-3xl font-semibold text-[#1F2421] sm:text-4xl">
                Tenang Merencanakan, Jelas di Setiap Angka
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#647068] sm:text-base">
                Menggabungkan spreadsheet keuangan, catatan vendor, daftar tamu, dan
                undangan digital dalam satu workspace privat agar Anda bisa fokus
                menikmati momen menuju hari pernikahan.
              </p>
              <div className="mt-6 space-y-4">
                {[
                  {
                    icon: ShieldCheck,
                    title: "Privasi Terjaga & Terisolasi",
                    text: "Setiap pasangan memiliki workspace terpisah dengan proteksi otorisasi server-side.",
                  },
                  {
                    icon: CalendarHeart,
                    title: "Terhubung Otomatis Antar Modul",
                    text: "Pembayaran vendor, mahar, dan seserahan dapat langsung masuk ke buku besar anggaran tanpa duplikasi.",
                  },
                  {
                    icon: Gift,
                    title: "Lengkap untuk Tradisi Indonesia",
                    text: "Mendukung alur KUA/Dukcapil, mahar emas/tunai, box seserahan, serta ucapan & amplop digital.",
                  },
                ].map((b) => {
                  const Icon = b.icon;
                  return (
                    <div key={b.title} className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF1EC] text-[#476251]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-[#1F2421]">
                          {b.title}
                        </h4>
                        <p className="mt-0.5 text-sm text-[#647068]">{b.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-[#E8DFD3] bg-white p-6 sm:p-8">
              <div className="flex items-center justify-between border-b border-[#EFEAE2] pb-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#647068]">
                    Cerita Pengguna
                  </p>
                  <h3 className="font-display text-2xl font-semibold">
                    Pengalaman Pasangan (Contoh Testimoni)
                  </h3>
                </div>
                <Users className="h-5 w-5 text-[#5C7C67]" />
              </div>
              <div className="mt-5 space-y-4">
                {SAMPLE_TESTIMONIALS.map((t) => (
                  <div
                    key={t.couple}
                    className="rounded-2xl bg-[#FAF8F5] p-4 border border-[#EFEAE2]"
                  >
                    <p className="text-sm italic leading-relaxed text-[#1F2421]">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                    <p className="mt-2 text-xs font-medium text-[#5C7C67]">
                      {t.couple}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Plans & Comparison Section */}
      <section id="harga" className="border-t border-[#E8DFD3] bg-[#FAF8F5] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge>
              <Crown className="h-3.5 w-3.5" />
              Harga &amp; Paket SaaS
            </Badge>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[#1F2421] sm:text-4xl">
              Pilih Paket yang Tepat untuk Persiapan Anda
            </h2>
            <p className="mt-3 text-sm text-[#647068] sm:text-base">
              Mulai gratis tanpa kartu kredit, atau buka seluruh modul Premium &amp; Lifetime dengan pembayaran instan Indonesia.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-3xl border bg-white p-6 shadow-xs ${
                  plan.isPopular
                    ? "border-[#5C7C67] ring-2 ring-[#5C7C67]/20"
                    : "border-[#E8DFD3]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#5C7C67]">
                      {plan.tier}
                    </span>
                    {plan.isPopular && (
                      <Badge className="bg-[#5C7C67] text-white">Paling Populer</Badge>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-[#1F2421]">
                    {plan.name}
                  </h3>
                  <p className="mt-3 font-display text-3xl font-semibold text-[#1F2421]">
                    {plan.priceIdr === 0 ? "Gratis" : formatIDR(plan.priceIdr)}
                    {plan.priceIdr > 0 && (
                      <span className="font-sans text-xs font-normal text-[#647068]">
                        {plan.billingInterval === "MONTHLY"
                          ? " / bulan"
                          : plan.billingInterval === "YEARLY"
                            ? " / tahun"
                            : " sekali bayar"}
                      </span>
                    )}
                  </p>
                  {plan.description && (
                    <p className="mt-2 text-xs leading-relaxed text-[#647068]">
                      {plan.description}
                    </p>
                  )}

                  <ul className="mt-5 space-y-2 border-t border-[#EFEAE2] pt-4 text-xs">
                    {plan.entitlements
                      .filter((e) => e.valueType === "LIMIT" || e.boolValue)
                      .slice(0, 7)
                      .map((ent) => (
                        <li key={ent.id} className="flex items-start gap-2 text-[#1F2421]">
                          <Check className="h-3.5 w-3.5 text-[#5C7C67] shrink-0 mt-0.5" />
                          <span>{ent.label || ent.featureKey}</span>
                        </li>
                      ))}
                  </ul>
                </div>

                <div className="mt-6">
                  <Link href={`/register?plan=${encodeURIComponent(plan.code)}`}>
                    <Button
                      variant={plan.isPopular ? "default" : "outline"}
                      className="w-full"
                    >
                      {plan.priceIdr === 0 ? "Mulai Gratis" : "Pilih Paket Ini"}
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Comparison Table */}
          {plans.length > 0 && (
            <div className="mt-14 overflow-x-auto rounded-3xl border border-[#E8DFD3] bg-white p-6">
              <h3 className="font-display text-2xl font-semibold text-[#1F2421]">
                Perbandingan Fitur Paket
              </h3>
              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
                    <th className="py-3 pr-4">Fitur / Kuota</th>
                    {plans.map((p) => (
                      <th key={p.id} className="py-3 px-3 text-center font-semibold text-[#1F2421]">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonFeatures.map(([featureKey, label]) => (
                    <tr key={featureKey} className="border-b border-[#EFEAE2]/70">
                      <td className="py-3 pr-4 text-xs font-medium text-[#1F2421]">
                        {label}
                      </td>
                      {plans.map((p) => {
                        const ent = p.entitlements.find((e) => e.featureKey === featureKey);
                        return (
                          <td key={p.id} className="py-3 px-3 text-center text-xs">
                            {!ent ? (
                              <span className="text-[#9EA69F]">-</span>
                            ) : ent.valueType === "LIMIT" ? (
                              <span className="font-semibold text-[#476251]">
                                {ent.intValue === -1
                                  ? "Tanpa Batas"
                                  : featureKey === "max_storage_mb"
                                    ? `${ent.intValue} MB`
                                    : ent.intValue}
                              </span>
                            ) : ent.boolValue ? (
                              <Check className="mx-auto h-4 w-4 text-[#5C7C67]" />
                            ) : (
                              <XIcon className="mx-auto h-4 w-4 text-[#C2C7C3]" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-[#E8DFD3] bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <Badge variant="secondary">FAQ</Badge>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[#1F2421] sm:text-4xl">
              Pertanyaan yang Sering Diajukan
            </h2>
          </div>
          <FaqAccordion items={LANDING_FAQS} />
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="relative isolate overflow-hidden rounded-3xl bg-[#5C7C67] px-6 py-12 text-center text-white shadow-lg sm:px-12 sm:py-16">
            <SectionBackdrop src={ctaBackdropSrc} bg="#46634F" text="#FFFFFF" accent="#E9D6B0" dim={0.5} minVeil={0.55} />
            <RevealGroup auto className="relative z-[1]">
            <h2 className="font-display text-3xl font-semibold sm:text-5xl">
              Siap Merencanakan Hari Bahagia Bersama?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-white/90 sm:text-base">
              Buat workspace pernikahan Anda dalam hitungan menit. Atur timeline,
              anggaran, mahar, vendor, hingga undangan digital di satu tempat.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register">
                <Button
                  size="lg"
                  className="bg-white text-[#1F2421] hover:bg-[#FAF8F5]"
                >
                  Mulai Rencanakan Gratis
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/demo/elegan-grey">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white/40 bg-transparent text-white hover:bg-white/10"
                >
                  Lihat Contoh Undangan
                </Button>
              </Link>
            </div>
            </RevealGroup>
          </div>
        </div>
      </section>
    </div>
  );
}
