"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FaqItem {
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.question}
            className="rounded-2xl border border-[#E8DFD3] bg-white transition-shadow hover:shadow-xs"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
            >
              <span className="text-sm font-semibold text-[#1F2421] sm:text-base">
                {item.question}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-[#647068] transition-transform duration-200",
                  isOpen && "rotate-180 text-[#5C7C67]"
                )}
              />
            </button>
            {isOpen && (
              <div className="border-t border-[#EFEAE2] px-5 py-4 text-sm leading-relaxed text-[#647068]">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
