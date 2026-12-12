import * as React from "react";
import { cn } from "@/lib/utils";

export function Progress({
  value = 0,
  className,
  indicatorClassName,
}: {
  value?: number;
  className?: string;
  indicatorClassName?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      className={cn(
        "h-2.5 w-full overflow-hidden rounded-full bg-[#EFEAE2]",
        className
      )}
    >
      <div
        className={cn(
          "h-full rounded-full bg-[#5C7C67] transition-all duration-300",
          indicatorClassName
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
