"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

const LIGHTBOX_EASE = [0.22, 1, 0.36, 1] as const;

export interface LightboxItem {
  id: string;
  url: string;
  caption: string | null;
}

/** Quiet, ink-black viewer. Swipe on touch, arrow keys on desktop, Esc to close. */
export function InvitationLightbox({
  items,
  index,
  onChange,
  onClose,
  contained,
  headingFont,
  reduced,
}: {
  items: LightboxItem[];
  index: number | null;
  onChange: (next: number) => void;
  onClose: () => void;
  contained: boolean;
  headingFont: string;
  reduced: boolean;
}) {
  const count = items.length;
  const open = index !== null && Boolean(items[index]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index !== null) onChange((index + 1) % count);
      if (e.key === "ArrowLeft" && index !== null) onChange((index - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    let prevOverflow = "";
    if (!contained) {
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", onKey);
      if (!contained) document.body.style.overflow = prevOverflow;
    };
  }, [open, index, count, onChange, onClose, contained]);

  const item = index !== null ? items[index] : undefined;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <AnimatePresence>
      {open && item && index !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Galeri foto"
          className={`${contained ? "absolute" : "fixed"} inset-0 z-[80] flex flex-col text-[#F6F1E7]`}
          style={{ backgroundColor: "rgba(16, 15, 14, 0.97)" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: LIGHTBOX_EASE }}
        >
          <div className="flex items-center justify-between px-5 py-4 text-[11px] uppercase tracking-[0.24em]">
            <span className="tabular-nums opacity-70">
              {pad(index + 1)} / {pad(count)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup foto"
              className="-mr-2 flex h-11 w-11 items-center justify-center opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.25} />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.img
                key={item.id}
                src={item.url}
                alt={item.caption || "Galeri"}
                className="max-h-full max-w-full object-contain select-none"
                draggable={false}
                drag={reduced || count < 2 ? false : "x"}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.35}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) onChange((index + 1) % count);
                  else if (info.offset.x > 60) onChange((index - 1 + count) % count);
                }}
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: LIGHTBOX_EASE }}
              />
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            {count > 1 ? (
              <button
                type="button"
                onClick={() => onChange((index - 1 + count) % count)}
                aria-label="Foto sebelumnya"
                className="flex h-11 w-11 items-center justify-center border border-white/20 hover:border-white/50 cursor-pointer transition-colors"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.25} />
              </button>
            ) : (
              <span className="w-11" />
            )}
            <p className="min-w-0 flex-1 truncate text-center text-lg italic font-light" style={{ fontFamily: headingFont }}>
              {item.caption || "\u00A0"}
            </p>
            {count > 1 ? (
              <button
                type="button"
                onClick={() => onChange((index + 1) % count)}
                aria-label="Foto berikutnya"
                className="flex h-11 w-11 items-center justify-center border border-white/20 hover:border-white/50 cursor-pointer transition-colors"
              >
                <ArrowRight className="h-4 w-4" strokeWidth={1.25} />
              </button>
            ) : (
              <span className="w-11" />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const FolioLightbox = InvitationLightbox;
