"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HeartHandshake, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const navLinks = (templateCount: number) => [
  { href: "/templates", label: `${templateCount} Template Undangan` },
  { href: "/features", label: "Fitur" },
  { href: "/#harga", label: "Harga" },
  { href: "/about", label: "Tentang" },
  { href: "/faq", label: "FAQ" },
];

export function PublicNavbar({ templateCount }: { templateCount: number }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const NAV_LINKS = navLinks(templateCount);

  // Only flips once per threshold crossing, never per scroll frame.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-500 ${
        scrolled
          ? "border-[#E8DFD3]/80 bg-[#FAF8F5]/92 shadow-[0_8px_30px_-18px_rgba(31,36,33,0.35)]"
          : "border-transparent bg-[#FAF8F5]/60"
      }`}
    >
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between px-4 transition-[height] duration-500 sm:px-6 ${
          scrolled ? "h-14" : "h-16"
        }`}
      >
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5C7C67] text-white shadow-xs">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl font-semibold tracking-tight text-[#1F2421]">
              EverAfter
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#647068] transition-colors hover:text-[#1F2421]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link href="/login">
            <Button variant="ghost" size="sm">
              Masuk
            </Button>
          </Link>
          <Link href="/register">
            <Button size="sm">Mulai Rencanakan</Button>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
          className="rounded-xl p-2 text-[#1F2421] hover:bg-[#F3EFEA] md:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#E8DFD3] bg-[#FAF8F5] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#F3EFEA]"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-[#E8DFD3] pt-3">
              <Link href="/login" onClick={() => setOpen(false)}>
                <Button variant="outline" className="w-full">
                  Masuk
                </Button>
              </Link>
              <Link href="/register" onClick={() => setOpen(false)}>
                <Button className="w-full">Mulai Rencanakan</Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
