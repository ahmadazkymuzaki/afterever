"use client";

import { useEffect, useState } from "react";

function computeRemaining(targetIso: string) {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) {
    return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { passed: false, days, hours, minutes, seconds };
}

export function LiveCountdown({ targetDate }: { targetDate: string | null }) {
  const [time, setTime] = useState(() =>
    targetDate ? computeRemaining(targetDate) : null
  );

  useEffect(() => {
    if (!targetDate) return;
    setTime(computeRemaining(targetDate));
    const id = setInterval(() => {
      setTime(computeRemaining(targetDate));
    }, 1000);
    return () => clearInterval(id);
  }, [targetDate]);

  if (!targetDate || !time) {
    return (
      <div className="rounded-2xl border border-[#D4E2D7] bg-white px-5 py-3 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647068]">
          Hitung Mundur
        </p>
        <p className="font-display text-2xl font-semibold text-[#647068]">
          Belum Diatur
        </p>
      </div>
    );
  }

  if (time.passed) {
    return (
      <div className="rounded-2xl border border-[#D4E2D7] bg-[#EBF1EC] px-5 py-3 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#476251]">
          Status Hari Bahagia
        </p>
        <p className="font-display text-2xl font-semibold text-[#476251]">
          Hari-H / Terlaksana
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#D4E2D7] bg-white px-4 py-3">
      <p className="mb-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-[#647068]">
        Menuju Hari Bahagia
      </p>
      <div className="flex items-center gap-2.5 text-center">
        {[
          { val: time.days, label: "Hari" },
          { val: time.hours, label: "Jam" },
          { val: time.minutes, label: "Mnt" },
          { val: time.seconds, label: "Dtk" },
        ].map((unit) => (
          <div key={unit.label} className="min-w-[40px]">
            <p className="font-display text-2xl font-semibold leading-none text-[#476251]">
              {String(unit.val).padStart(2, "0")}
            </p>
            <p className="mt-1 text-[10px] text-[#647068]">{unit.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
