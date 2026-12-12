"use client";

import { Lock, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ClientSettingItem } from "./types";

function SourceBadge({ source, readOnly }: { source: ClientSettingItem["source"]; readOnly: boolean }) {
  if (readOnly) {
    return (
      <Badge className="bg-slate-100 text-slate-700 border-slate-200 text-[10px]">
        Terkunci
      </Badge>
    );
  }
  if (source === "DATABASE") {
    return (
      <Badge className="bg-[#EBF1EC] text-[#476251] border-[#C8D9CC] text-[10px]">
        Database
      </Badge>
    );
  }
  if (source === "ENV_FALLBACK") {
    return (
      <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[10px]">
        .env Fallback
      </Badge>
    );
  }
  return (
    <Badge className="bg-[#FAF8F5] text-[#647068] border-[#EFEAE2] text-[10px]">
      Default
    </Badge>
  );
}

export function SettingField({
  item,
  value,
  clearSecret,
  canManageSecrets,
  onChange,
  onToggleClearSecret,
}: {
  item: ClientSettingItem;
  value: string;
  clearSecret?: boolean;
  canManageSecrets: boolean;
  onChange: (nextVal: string) => void;
  onToggleClearSecret?: (clear: boolean) => void;
}) {
  const lockedSecret = item.isSecret && !canManageSecrets;
  const isDisabled = item.readOnly || lockedSecret;

  return (
    <div className="space-y-1.5 rounded-2xl border border-[#EFEAE2] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <Label htmlFor={`setting-${item.key}`} className="text-sm font-semibold text-[#1F2421]">
            {item.label}
          </Label>
          <p className="font-mono text-[10px] text-[#8B948D]">{item.key}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {item.isSecret && (
            <Badge className="bg-slate-900 text-white text-[10px] gap-1">
              <Lock className="h-2.5 w-2.5" />
              AES-256-GCM
            </Badge>
          )}
          <SourceBadge source={item.source} readOnly={item.readOnly} />
        </div>
      </div>

      {item.valueType === "BOOLEAN" ? (
        <div className="flex items-center justify-between rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] px-3 py-2">
          <span className="text-xs font-medium text-[#1F2421]">
            {value === "true" ? "Aktif" : "Nonaktif"}
          </span>
          <button
            id={`setting-${item.key}`}
            type="button"
            disabled={isDisabled}
            onClick={() => onChange(value === "true" ? "false" : "true")}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              value === "true" ? "bg-[#5C7C67]" : "bg-stone-300"
            } disabled:opacity-50`}
            aria-pressed={value === "true"}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                value === "true" ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      ) : item.valueType === "ENUM" && item.options ? (
        <select
          id={`setting-${item.key}`}
          disabled={isDisabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex h-10 w-full rounded-xl border border-[#DED8CE] bg-white px-3 text-sm text-[#1F2421] focus:outline-none focus:ring-2 focus:ring-[#5C7C67]/30 disabled:bg-[#FAF8F5]"
        >
          {item.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : item.valueType === "TEXTAREA" ? (
        <textarea
          id={`setting-${item.key}`}
          disabled={isDisabled}
          rows={3}
          value={value}
          placeholder={item.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-[#DED8CE] bg-white p-3 text-sm text-[#1F2421] focus:outline-none focus:ring-2 focus:ring-[#5C7C67]/30 disabled:bg-[#FAF8F5]"
        />
      ) : item.isSecret ? (
        <div className="space-y-2">
          <Input
            id={`setting-${item.key}`}
            type="password"
            autoComplete="new-password"
            disabled={isDisabled || clearSecret}
            value={clearSecret ? "" : value}
            placeholder={
              lockedSecret
                ? "Aktifkan & verifikasi MFA untuk mengubah secret"
                : item.maskedPreview
                  ? `Tersimpan: ${item.maskedPreview} (kosongkan jika tidak diubah)`
                  : item.placeholder || "Masukkan kredensial rahasia"
            }
            onChange={(e) => onChange(e.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#647068]">
            <span>
              {item.hasValue
                ? `Status: Tersimpan terenkripsi (${item.maskedPreview ?? "••••••••"}). Kosongkan input untuk mempertahankan nilai sebelumnya.`
                : "Belum dikonfigurasi."}
            </span>
            {item.hasValue && canManageSecrets && onToggleClearSecret && (
              <button
                type="button"
                onClick={() => onToggleClearSecret(!clearSecret)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-medium transition cursor-pointer ${
                  clearSecret
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : "text-[#647068] hover:bg-[#FAF8F5]"
                }`}
              >
                <RotateCcw className="h-3 w-3" />
                {clearSecret ? "Batal Hapus Secret" : "Hapus Secret"}
              </button>
            )}
          </div>
        </div>
      ) : (
        <Input
          id={`setting-${item.key}`}
          type={item.valueType === "NUMBER" ? "number" : "text"}
          min={item.min}
          max={item.max}
          disabled={isDisabled}
          value={value}
          placeholder={item.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      <p className="text-[11px] leading-relaxed text-[#647068]">{item.description}</p>
    </div>
  );
}
