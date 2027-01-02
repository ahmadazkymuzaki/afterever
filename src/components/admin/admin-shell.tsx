"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  BarChart3,
  Building2,
  CreditCard,
  Crown,
  Image as ImageIcon,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Analitik Platform", icon: BarChart3 },
  { href: "/admin/users", label: "Pengguna", icon: Users },
  { href: "/admin/workspaces", label: "Workspace Pasangan", icon: Building2 },
  { href: "/admin/subscriptions", label: "Langganan", icon: Crown },
  { href: "/admin/payments", label: "Pembayaran & Kupon", icon: CreditCard },
  { href: "/admin/plans", label: "Paket & Harga", icon: Package },
  { href: "/admin/templates", label: "Template & Foto Demo", icon: ImageIcon },
  { href: "/admin/settings", label: "Konfigurasi & MFA", icon: Settings },
  { href: "/admin/audit-logs", label: "Audit Log", icon: Activity },
  { href: "/admin/system", label: "Sistem & Update", icon: RefreshCw },
];

export function AdminShell({
  children,
  adminName,
  adminEmail,
  mfaEnabled,
}: {
  children: React.ReactNode;
  adminName: string;
  adminEmail: string;
  mfaEnabled: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
    toast.success("Sesi Super Admin diakhiri.");
    window.location.assign("/admin/login");
  }

  function navList(onClick?: () => void) {
    return (
      <nav className="space-y-1 p-3">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClick}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-[#5C7C67] text-white"
                  : "text-[#B5C4BA] hover:bg-[#27362D] hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAF8F5]">
      {/* Desktop Executive Dark Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-[#2C3B32] bg-[#18211C] text-[#FAF8F5] sticky top-0 h-screen">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#2C3B32] px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5C7C67] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold leading-none">EverAfter</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-widest text-[#8AB096]">
              Super Admin Console
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-2">{navList()}</div>

        <div className="border-t border-[#2C3B32] p-3">
          <div className="rounded-xl bg-[#1F2B24] p-3 text-xs">
            <p className="truncate font-semibold text-white">{adminName}</p>
            <p className="truncate text-[11px] text-[#A8B7AD]">{adminEmail}</p>
            <div className="mt-2 flex items-center justify-between">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  mfaEnabled
                    ? "bg-[#5C7C67]/30 text-[#9AD0AC]"
                    : "bg-amber-500/20 text-amber-300"
                )}
              >
                {mfaEnabled ? "MFA Aktif" : "MFA Nonaktif"}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#B5C4BA] hover:bg-[#2C3B32] hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#2C3B32] bg-[#18211C] px-4 text-white lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 hover:bg-[#27362D]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-lg font-semibold">EverAfter Admin</span>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg p-1.5 hover:bg-[#27362D]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex h-full w-64 flex-col bg-[#18211C] text-white">
            <div className="flex h-14 items-center justify-between border-b border-[#2C3B32] px-4">
              <span className="font-display text-lg font-semibold">Super Admin</span>
              <button type="button" onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {navList(() => setMobileOpen(false))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
