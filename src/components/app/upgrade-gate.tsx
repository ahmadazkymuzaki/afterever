import Link from "next/link";
import { ArrowRight, Crown, ShieldAlert, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface UpgradeGateProps {
  featureName: string;
  description: string;
  currentPlanName: string;
  isExpired?: boolean;
  preservedCount?: number;
  preservedLabel?: string;
}

export function UpgradeGate({
  featureName,
  description,
  currentPlanName,
  isExpired = false,
  preservedCount = 0,
  preservedLabel = "catatan tersimpan",
}: UpgradeGateProps) {
  return (
    <Card className="mx-auto max-w-2xl border-[#E8DFD3] bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF1EC] text-[#476251]">
        {isExpired ? (
          <ShieldAlert className="h-7 w-7 text-amber-700" />
        ) : (
          <Crown className="h-7 w-7 text-[#5C7C67]" />
        )}
      </div>

      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#F3EFEA] px-3 py-1 text-xs font-medium text-[#647068]">
        <Sparkles className="h-3.5 w-3.5 text-[#5C7C67]" />
        {isExpired ? "Langganan Berakhir" : `Paket Saat Ini: ${currentPlanName}`}
      </span>

      <h2 className="mt-4 font-display text-2xl font-semibold text-[#1F2421]">
        {isExpired
          ? `Perpanjang Langganan untuk Mengakses ${featureName}`
          : `Fitur ${featureName} Tersedia di Paket Premium & Lifetime`}
      </h2>

      <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#647068]">
        {description}
      </p>

      {preservedCount > 0 && (
        <div className="mx-auto mt-4 max-w-md rounded-xl border border-[#D4E2D7] bg-[#EBF1EC]/60 px-4 py-3 text-xs text-[#476251]">
          Seluruh data Anda tetap aman: tercatat{" "}
          <strong>
            {preservedCount} {preservedLabel}
          </strong>{" "}
          yang siap diakses kembali begitu paket Anda aktif.
        </div>
      )}

      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link href="/app/billing/plans">
          <Button>
            {isExpired ? "Perpanjang Paket Sekarang" : "Upgrade ke Premium"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
        <Link href="/app/billing">
          <Button variant="outline">Kelola Langganan</Button>
        </Link>
      </div>
    </Card>
  );
}
