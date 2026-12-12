import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = "sage",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  accent?: "sage" | "gold" | "neutral" | "rose";
  className?: string;
}) {
  const accentStyles = {
    sage: "bg-[#EBF1EC] text-[#476251]",
    gold: "bg-[#FAF3E6] text-[#8E6D3B]",
    neutral: "bg-[#F3EFEA] text-[#1F2421]",
    rose: "bg-rose-50 text-rose-700",
  };

  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-[#647068]">
            {label}
          </p>
          <p className="mt-1.5 truncate text-xl font-semibold text-[#1F2421] sm:text-2xl">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-[#647068]">{hint}</p>}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            accentStyles[accent]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}
