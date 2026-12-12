import Link from "next/link";
import {
  Archive,
  CalendarDays,
  CheckSquare,
  FileText,
  Gem,
  Gift,
  HeartHandshake,
  Image as ImageIcon,
  LayoutGrid,
  MessageCircle,
  Palette,
  PiggyBank,
  QrCode,
  Shirt,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const MODULES = [
  {
    icon: HeartHandshake,
    title: "Workspace Kolaborasi Pasangan",
    desc: "Dua akun terpisah (Owner & Partner) dalam satu ruang privat dengan log aktivitas dan notifikasi bersama.",
  },
  {
    icon: CheckSquare,
    title: "Checklist 22 Kategori",
    desc: "Daftar tugas otomatis dari H-12 bulan hingga pasca-nikah dengan tampilan List, Kanban, dan Kalender.",
  },
  {
    icon: CalendarDays,
    title: "Timeline & Kalender Pernikahan",
    desc: "Kalender bulanan dan mingguan untuk jadwal meeting vendor, fitting busana, pembayaran, dan milestone.",
  },
  {
    icon: Wallet,
    title: "Budget Planner IDR",
    desc: "Kelola 18 kategori anggaran dalam Rupiah bulat, lacak DP, cicilan, sisa bayar, dan ekspor laporan.",
  },
  {
    icon: PiggyBank,
    title: "Perencana Tabungan Berdua",
    desc: "Hitung rekomendasi setoran bulanan/mingguan serta rekam kontribusi tabungan masing-masing pasangan.",
  },
  {
    icon: Gem,
    title: "Manajemen Mahar / Mas Kawin",
    desc: "Catat mahar emas (gram), uang tunai, perhiasan, perlengkapan ibadah, foto referensi, dan sinkron ke budget.",
  },
  {
    icon: Gift,
    title: "Manajemen Seserahan / Hantaran",
    desc: "Kelompokkan isi seserahan ke 10 kategori, pantau status belanja hingga pengemasan box.",
  },
  {
    icon: Store,
    title: "Manajemen Vendor Privat",
    desc: "Simpan kontak WhatsApp vendor, perbandingan paket, nilai negosiasi, kontrak PDF, dan jadwal termin.",
  },
  {
    icon: Users,
    title: "Undangan Digital, WhatsApp & Tamu",
    desc: "Website undangan multi-template dengan link personal tamu, WhatsApp Click-to-Chat, RSVP, dan impor CSV.",
  },
  {
    icon: QrCode,
    title: "QR Check-in & Denah Duduk",
    desc: "Pemindai QR check-in ramah ponsel di meja penerima tamu serta pengaturan meja & kursi drag-and-drop.",
  },
  {
    icon: FileText,
    title: "Dokumen KUA / Dukcapil",
    desc: "Checklist berkas resmi pernikahan Indonesia lengkap dengan upload aman ke penyimpanan privat.",
  },
  {
    icon: Shirt,
    title: "Busana, Cincin & Moodboard",
    desc: "Pantau ukuran baju, jadwal fitting, spesifikasi cincin kawin, dan papan inspirasi warna/dekorasi.",
  },
  {
    icon: LayoutGrid,
    title: "Rundown Hari-H & Ekspor PDF",
    desc: "Susun jadwal akad dan resepsi per menit beserta PIC dan kontak vendor, siap cetak ke PDF.",
  },
  {
    icon: ImageIcon,
    title: "Galeri, Catatan & Arsip Pasca-Nikah",
    desc: "Album foto terorganisir, catatan rapat keluarga, notifikasi pengingat, dan laporan akhir pernikahan.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <Badge>Fitur Lengkap EverAfter</Badge>
        <h1 className="mt-3 font-display text-4xl font-semibold text-[#1F2421] sm:text-5xl">
          Dirancang untuk Setiap Detail Pernikahan
        </h1>
        <p className="mt-3 text-sm text-[#647068] sm:text-base">
          Setiap modul saling terintegrasi agar persiapan pernikahan Anda dan pasangan
          tetap terstruktur dari hari pertama hingga acara selesai.
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.title}
              className="rounded-2xl border border-[#E8DFD3] bg-white p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1EC] text-[#476251]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-[#1F2421]">
                {m.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#647068]">
                {m.desc}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-14 text-center">
        <Link href="/register">
          <Button size="lg">
            <MessageCircle className="h-4 w-4" />
            Buat Workspace Pernikahan Sekarang
          </Button>
        </Link>
      </div>
    </div>
  );
}
