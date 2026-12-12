import Link from "next/link";
import { HeartHandshake, Lock, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="text-center">
        <Badge>Tentang EverAfter</Badge>
        <h1 className="mt-3 font-display text-4xl font-semibold text-[#1F2421] sm:text-5xl">
          Ruang Privat untuk Merangkai Hari Bahagia
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#647068]">
          EverAfter lahir dari kebutuhan nyata pasangan di Indonesia yang sering
          kewalahan mengelola puluhan file spreadsheet, grup chat, catatan mahar,
          seserahan, hingga undangan tamu yang terpisah-pisah.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-[#E8DFD3] bg-white p-6">
          <HeartHandshake className="h-6 w-6 text-[#5C7C67]" />
          <h2 className="mt-3 text-base font-semibold">Fokus pada Pasangan</h2>
          <p className="mt-2 text-sm text-[#647068]">
            Bukan marketplace vendor atau portal iklan. EverAfter memberi Anda kendali
            penuh atas rencana pernikahan Anda sendiri.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8DFD3] bg-white p-6">
          <Lock className="h-6 w-6 text-[#5C7C67]" />
          <h2 className="mt-3 text-base font-semibold">Keamanan & Privasi</h2>
          <p className="mt-2 text-sm text-[#647068]">
            Setiap workspace terisolasi penuh. Dokumen KUA, kontrak vendor, dan catatan
            keuangan Anda tidak pernah terbuka ke publik.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8DFD3] bg-white p-6">
          <Sparkles className="h-6 w-6 text-[#5C7C67]" />
          <h2 className="mt-3 text-base font-semibold">Konteks Indonesia</h2>
          <p className="mt-2 text-sm text-[#647068]">
            Dibangun dengan dukungan Rupiah (IDR), zona waktu WIB, panduan berkas KUA &
            Dukcapil, mahar, seserahan, serta sebar undangan WhatsApp.
          </p>
        </div>
      </div>

      <div className="mt-12 rounded-3xl border border-[#E8DFD3] bg-white p-8 text-center">
        <h3 className="font-display text-2xl font-semibold text-[#1F2421]">
          Mulai Langkah Pertama Anda Hari Ini
        </h3>
        <p className="mt-2 text-sm text-[#647068]">
          Daftarkan akun, selesaikan wizard onboarding, dan undang pasangan Anda.
        </p>
        <div className="mt-6">
          <Link href="/register">
            <Button size="lg">Mulai Rencanakan</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
