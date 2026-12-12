"use client";

import { motion } from "framer-motion";
import { CalendarDays, Gift, Heart, Home, Images, MessageSquareHeart } from "lucide-react";
import type { NavStyleVariant } from "@/lib/invitations/types";
import { hexWithAlpha } from "@/lib/invitations/types";

export interface NavItemTarget {
  id: "hero" | "couple" | "events" | "gallery" | "rsvp" | "gift";
  label: string;
}

export const INVITATION_NAV_ITEMS: NavItemTarget[] = [
  { id: "hero", label: "Home" },
  { id: "couple", label: "Couple" },
  { id: "events", label: "Event" },
  { id: "gallery", label: "Gallery" },
  { id: "rsvp", label: "RSVP" },
  { id: "gift", label: "Gift" },
];

const ICONS = {
  hero: Home,
  couple: Heart,
  events: CalendarDays,
  gallery: Images,
  rsvp: MessageSquareHeart,
  gift: Gift,
} as const;

interface InvitationNavbarProps {
  activeSection: string;
  onNavigate: (id: string) => void;
  navVariant: NavStyleVariant;
  primaryColor: string;
  surfaceColor: string;
  textColor: string;
  coupleShortTitle: string;
  visibleIds: Set<string>;
  contained?: boolean;
  forceMobileBar?: boolean;
}

export function InvitationNavbar({
  activeSection,
  onNavigate,
  navVariant,
  primaryColor,
  surfaceColor,
  textColor,
  coupleShortTitle,
  visibleIds,
  contained = false,
  forceMobileBar = false,
}: InvitationNavbarProps) {
  const items = INVITATION_NAV_ITEMS.filter((i) => visibleIds.has(i.id));
  if (items.length === 0) return null;

  const isPill = navVariant === "floating-pill" || navVariant === "botanical-soft";
  const isOrnate = navVariant === "ornate-gold";
  const isDarkCinema = navVariant === "dark-cinema";

  const bgAlpha = isDarkCinema ? 0.92 : 0.88;

  const mobileWrapperClass = contained
    ? "sticky bottom-2 z-30 mx-auto w-full px-2 pt-2 pointer-events-none"
    : forceMobileBar
      ? "fixed bottom-0 inset-x-0 z-40 px-3 pb-2 pointer-events-none ea-safe-bottom"
      : "fixed bottom-0 inset-x-0 z-40 px-3 pb-2 pointer-events-none ea-safe-bottom lg:hidden";

  const desktopWrapperClass = contained
    ? "hidden"
    : forceMobileBar
      ? "hidden"
      : "hidden lg:block sticky top-3 z-30 mx-auto max-w-4xl px-4 pt-3";

  return (
    <>
      {/* Desktop Top Horizontal Navigation */}
      <nav aria-label="Navigasi Undangan Desktop" className={desktopWrapperClass}>
        <div
          className="flex items-center justify-between rounded-full px-5 py-2.5 shadow-lg backdrop-blur-md"
          style={{
            backgroundColor: hexWithAlpha(surfaceColor, bgAlpha),
            color: textColor,
            border: `1px solid ${hexWithAlpha(primaryColor, isOrnate ? 0.5 : 0.25)}`,
          }}
        >
          <button
            type="button"
            onClick={() => onNavigate("hero")}
            className="text-sm font-semibold tracking-wide cursor-pointer truncate max-w-[180px]"
            style={{ color: primaryColor }}
          >
            {coupleShortTitle}
          </button>

          <div className="flex items-center gap-1">
            {items.map((item) => {
              const Icon = ICONS[item.id];
              const isActive = activeSection === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onNavigate(item.id)}
                  className="relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                  style={{
                    color: isActive ? primaryColor : textColor,
                    borderBottom:
                      navVariant === "minimal-underline" && isActive
                        ? `2px solid ${primaryColor}`
                        : undefined,
                  }}
                >
                  {isActive && navVariant !== "minimal-underline" && (
                    <motion.span
                      layoutId={contained ? "ea-nav-c-desk" : "ea-nav-live-desk"}
                      className="absolute inset-0 rounded-full -z-10"
                      style={{ backgroundColor: hexWithAlpha(primaryColor, 0.16) }}
                      transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    />
                  )}
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Mobile Android-Style Bottom Navigation Bar */}
      <nav aria-label="Navigasi Undangan Mobile" className={mobileWrapperClass}>
        <div
          className={`pointer-events-auto mx-auto grid max-w-md shadow-xl backdrop-blur-lg ${
            isPill ? "rounded-2xl" : "rounded-2xl"
          } px-1.5 py-1.5`}
          style={{
            gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
            backgroundColor: hexWithAlpha(surfaceColor, bgAlpha),
            color: textColor,
            border: `1px solid ${hexWithAlpha(primaryColor, isOrnate ? 0.55 : 0.28)}`,
          }}
        >
          {items.map((item) => {
            const Icon = ICONS[item.id];
            const isActive = activeSection === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onNavigate(item.id)}
                className="relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-medium transition-colors cursor-pointer"
                style={{
                  color: isActive ? primaryColor : hexWithAlpha(textColor, 0.72),
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId={contained ? "ea-nav-c-mob" : "ea-nav-live-mob"}
                    className="absolute inset-0 rounded-xl -z-10"
                    style={{ backgroundColor: hexWithAlpha(primaryColor, 0.16) }}
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  />
                )}
                <Icon className={`h-4 w-4 ${isActive ? "scale-110" : ""} transition-transform`} />
                <span className="truncate max-w-full leading-none">{item.label}</span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
