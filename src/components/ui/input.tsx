import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          "flex h-10 w-full rounded-xl border border-[#E8DFD3] bg-white px-3.5 py-2 text-sm text-[#1F2421] placeholder:text-[#9AA39C] transition-colors focus-visible:outline-none focus-visible:border-[#5C7C67] focus-visible:ring-2 focus-visible:ring-[#5C7C67]/20 disabled:cursor-not-allowed disabled:bg-[#F3EFEA] disabled:opacity-60",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
