import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(
            "flex h-10 w-full appearance-none rounded-xl border border-[#E8DFD3] bg-white px-3.5 py-2 pr-9 text-sm text-[#1F2421] transition-colors focus-visible:outline-none focus-visible:border-[#5C7C67] focus-visible:ring-2 focus-visible:ring-[#5C7C67]/20 disabled:cursor-not-allowed disabled:bg-[#F3EFEA]",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
