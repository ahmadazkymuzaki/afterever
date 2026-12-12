"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Archive,
  Bell,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Crown,
  FileText,
  Gem,
  Gift,
  Heart,
  HeartHandshake,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Palette,
  PiggyBank,
  QrCode,
  Send,
  Settings,
  Shirt,
  StickyNote,
  Store,
  Table2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";

interface NavGroup {
  title: string;
  items: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Utama",
    items: [
      { href: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/app/wedding-profile", label: "Profil Pernikahan", icon: Heart },
    ],
  },
  {
    title: "Persiapan",
    items: [
      { href: "/app/checklist", label: "Checklist Tugas", icon: CheckSquare },
      { href: "/app/timeline", label: "Timeline", icon: ListChecks },
      { href: "/app/calendar", label: "Kalender", icon: CalendarDays },
      { href: "/app/documents", label: "Dokumen Nikah", icon: FileText },
      { href: "/app/outfits", label: "Busana & Fitting", icon: Shirt },
      { href: "/app/rings", label: "Cincin Nikah", icon: Gem },
      { href: "/app/moodboard", label: "Moodboard", icon: Palette },
    ],
  },
  {
    title: "Keuangan",
    items: [
      { href: "/app/budget", label: "Anggaran (Budget)", icon: Wallet },
      { href: "/app/savings", label: "Tabungan Berdua", icon: PiggyBank },
      { href: "/app/mahar", label: "Mahar / Mas Kawin", icon: Gem },
      { href: "/app/seserahan", label: "Seserahan / Hantaran", icon: Gift },
    ],
  },
  {
    title: "Tamu & Undangan",
    items: [
      { href: "/app/vendors", label: "Vendor Privat", icon: Store },
      { href: "/app/guests", label: "Tamu & RSVP", icon: Users },
      { href: "/app/invitations", label: "Undangan & WhatsApp", icon: Send },
      { href: "/app/checkin", label: "QR Check-in", icon: QrCode },
      { href: "/app/seating", label: "Denah Duduk", icon: Table2 },
    ],
  },
  {
    title: "Hari-H & Lainnya",
    items: [
      { href: "/app/rundown", label: "Rundown Hari-H", icon: Clock },
      { href: "/app/gallery", label: "Galeri Foto", icon: ImageIcon },
      { href: "/app/notes", label: "Catatan Bersama", icon: StickyNote },
      { href: "/app/notifications", label: "Notifikasi", icon: Bell },
      { href: "/app/after-wedding", label: "Arsip Pasca-Nikah", icon: Archive },
      { href: "/app/billing", label: "Langganan & Billing", icon: CreditCard },
      { href: "/app/settings", label: "Pengaturan", icon: Settings },
    ],
  },
];

const MOBILE_BOTTOM_TABS = [
  { href: "/app/dashboard", label: "Beranda", icon: Home },
  { href: "/app/checklist", label: "Tugas", icon: CheckSquare },
  { href: "/app/budget", label: "Budget", icon: Wallet },
  { href: "/app/guests", label: "Tamu", icon: Users },
];

export function AppShell({
  children,
  workspaceName,
  userName,
  userAvatar,
  userRole,
  unreadNotifications,
  subscriptionInfo,
}: {
  children: React.ReactNode;
  workspaceName: string;
  userName: string;
  userAvatar?: string | null;
  userRole: string;
  unreadNotifications: number;
  subscriptionInfo?: {
    planName: string;
    tier: string;
    status: string;
    isExpired: boolean;
    isGracePeriod: boolean;
    daysRemaining: number | null;
  };
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
    toast.success("Anda telah keluar.");
    window.location.assign("/login");
  }

  function renderNavLinks(onItemClick?: () => void) {
    return (
      <div className="space-y-5 px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#8B948D]">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/app/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onItemClick}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-[#EBF1EC] text-[#476251]"
                        : "text-[#647068] hover:bg-[#F3EFEA] hover:text-[#1F2421]"
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-[#5C7C67]" : "text-[#7A847D]"
                        )}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed &&
                      item.href === "/app/notifications" &&
                      unreadNotifications > 0 && (
                        <span className="ml-2 rounded-full bg-[#5C7C67] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {unreadNotifications}
                        </span>
                      )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#FAF8F5]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "no-print hidden lg:flex flex-col border-r border-[#E8DFD3] bg-white transition-all duration-200 sticky top-0 h-screen",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#EFEAE2] px-4">
          <Link href="/app/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5C7C67] text-white">
              <HeartHandshake className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-display text-lg font-semibold leading-none text-[#1F2421]">
                  EverAfter
                </span>
                <span className="block truncate text-[11px] text-[#647068] mt-0.5">
                  {workspaceName}
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Toggle sidebar"
            className="rounded-lg p-1.5 text-[#647068] hover:bg-[#F3EFEA] cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-[#EFEAE2] p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] p-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar src={userAvatar} name={userName} size="sm" />
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#1F2421]">
                    {userName}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-[#647068]">
                    {userRole}
                    {subscriptionInfo ? ` · ${subscriptionInfo.tier}` : ""}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar"
                className="rounded-lg p-1.5 text-[#647068] hover:bg-[#E8DFD3] hover:text-[#1F2421] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Mobile/Tablet Header */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E8DFD3] bg-white/95 px-4 backdrop-blur-sm lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu"
            className="rounded-xl p-2 text-[#1F2421] hover:bg-[#F3EFEA]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/app/dashboard" className="flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-[#5C7C67]" />
            <span className="font-display text-lg font-semibold">{workspaceName}</span>
          </Link>
          <Link
            href="/app/notifications"
            className="relative rounded-xl p-2 text-[#1F2421] hover:bg-[#F3EFEA]"
          >
            <Bell className="h-5 w-5" />
            {unreadNotifications > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#5C7C67]" />
            )}
          </Link>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
          {subscriptionInfo &&
            (subscriptionInfo.isExpired ||
              subscriptionInfo.isGracePeriod ||
              (subscriptionInfo.tier !== "FREE" &&
                subscriptionInfo.daysRemaining !== null &&
                subscriptionInfo.daysRemaining <= 7)) && (
              <div className="no-print mx-auto mb-5 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>
                    {subscriptionInfo.isExpired
                      ? `Langganan ${subscriptionInfo.planName} telah berakhir. Seluruh data Anda tersimpan aman—perpanjang untuk membuka kembali fitur Premium.`
                      : subscriptionInfo.isGracePeriod
                        ? `Langganan ${subscriptionInfo.planName} berada di masa tenggang. Segera perpanjang agar akses fitur Premium tidak terkunci.`
                        : `Langganan ${subscriptionInfo.planName} akan berakhir dalam ${subscriptionInfo.daysRemaining} hari.`}
                  </span>
                </div>
                <Link
                  href="/app/billing/plans"
                  className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                >
                  Perpanjang Paket
                </Link>
              </div>
            )}
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="no-print fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#E8DFD3] bg-white/95 py-1.5 backdrop-blur-md lg:hidden">
          {MOBILE_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium",
                  active ? "text-[#5C7C67]" : "text-[#647068]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium text-[#647068]"
          >
            <Menu className="h-4 w-4" />
            <span>Menu</span>
          </button>
        </nav>
      </div>

      {/* Mobile Full Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1F2421]/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-[#EFEAE2] px-4">
              <span className="font-display text-lg font-semibold">EverAfter</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-[#647068]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileOpen(false))}
            </div>
            <div className="border-t border-[#EFEAE2] p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F3EFEA] px-3 py-2 text-sm font-medium text-[#1F2421]"
              >
                <LogOut className="h-4 w-4" />
                Keluar Akun
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
