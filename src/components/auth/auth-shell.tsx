import Link from "next/link";
import { HeartHandshake } from "lucide-react";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#FAF8F5] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5C7C67] text-white shadow-xs">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <span className="font-display text-2xl font-semibold text-[#1F2421]">
            EverAfter
          </span>
        </Link>

        <div className="rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="font-display text-3xl font-semibold text-[#1F2421]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-[#647068]">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
