import { Badge } from "@/components/ui/badge";
import { FaqAccordion, type FaqItem } from "@/components/public/faq-accordion";

const ALL_FAQS: FaqItem[] = [
  {
    question: "Bagaimana cara mengundang pasangan agar bisa mengelola workspace bersama?",
    answer:
      "Setelah masuk dan menyelesaikan onboarding, buka menu Pengaturan -> Kolaborasi Pasangan, masukkan email pasangan Anda, lalu kirim atau salin tautan undangan. Pasangan dapat mendaftar atau masuk dengan akun mereka sendiri untuk langsung tergabung.",
  },
  {
    question: "Apakah transaksi dari modul Mahar, Seserahan, atau Vendor otomatis tercatat di Budget?",
    answer:
      "Ya, Anda dapat mengaktifkan opsi sinkronisasi ke anggaran saat mencatat pembelian mahar, seserahan, atau pembayaran DP/cicilan vendor. Sistem mencegah pencatatan ganda secara otomatis di level database.",
  },
  {
    question: "Bagaimana keamanan undangan digital publik (/i/slug)?",
    answer:
      "Halaman undangan publik hanya menampilkan informasi yang Anda publikasikan secara eksplisit (nama mempelai, jadwal acara, peta, galeri undangan, dan amplop digital). Data anggaran, berkas KUA, atau catatan privat tidak pernah terekspos.",
  },
  {
    question: "Apakah QR Check-in mencegah tamu check-in dua kali?",
    answer:
      "Ya. Setiap tamu mendapatkan token QR unik. Saat dipindai di hari-H, sistem memvalidasi token, mencatat waktu check-in, dan menandai jika tamu sudah pernah check-in sebelumnya.",
  },
  {
    question: "Bagaimana format penyimpanan uang Rupiah (IDR) di EverAfter?",
    answer:
      "Seluruh nominal keuangan disimpan sebagai bilangan bulat Rupiah (integer IDR) untuk menghindari galat pembulatan angka desimal pada perhitungan anggaran dan cicilan.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="mb-10 text-center">
        <Badge>Pusat Bantuan</Badge>
        <h1 className="mt-3 font-display text-4xl font-semibold text-[#1F2421]">
          Pertanyaan Umum (FAQ)
        </h1>
        <p className="mt-3 text-sm text-[#647068]">
          Jawaban atas pertanyaan seputar kolaborasi pasangan, keuangan, undangan digital,
          dan keamanan data di EverAfter.
        </p>
      </div>
      <FaqAccordion items={ALL_FAQS} />
    </div>
  );
}
