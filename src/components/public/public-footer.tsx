import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { INVITATION_TEMPLATES } from "@/lib/invitations/templates-registry";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E8DFD3] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5C7C67] text-white">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <span className="font-display text-xl font-semibold text-[#1F2421]">
                EverAfter
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#647068]">
              Workspace perencanaan pernikahan privat untuk calon pengantin Indonesia.
              Kelola persiapan, keuangan, mahar, seserahan, vendor, tamu, dan undangan
              digital dalam satu tempat yang tenang.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1F2421]">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647068]">
              <li>
                <Link href="/templates" className="hover:text-[#1F2421]">
                  Galeri Template Undangan ({INVITATION_TEMPLATES.length})
                </Link>
              </li>
              <li>
                <Link href="/features" className="hover:text-[#1F2421]">
                  Semua Fitur
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#1F2421]">
                  Tentang EverAfter
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#1F2421]">
                  Pertanyaan Umum (FAQ)
                </Link>
              </li>
              <li>
                <Link href="/demo/elegan-grey" className="hover:text-[#1F2421]">
                  Live Demo Undangan Digital
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1F2421]">
              Mulai Sekarang
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#647068]">
              <li>
                <Link href="/register" className="hover:text-[#1F2421]">
                  Buat Akun Pasangan
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#1F2421]">
                  Masuk ke Workspace
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="hover:text-[#1F2421]">
                  Lupa Kata Sandi
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#EFEAE2] pt-6 text-xs text-[#647068] sm:flex-row">
          <p>© {new Date().getFullYear()} EverAfter — Your Wedding, Beautifully Planned.</p>
          <p>Dirancang khusus untuk calon pengantin Indonesia (IDR · WIB)</p>
        </div>
      </div>
    </footer>
  );
}
