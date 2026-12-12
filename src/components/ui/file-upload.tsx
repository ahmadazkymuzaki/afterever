"use client";

import * as React from "react";
import { Upload, X, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function FileUploadField({
  value,
  onChange,
  module,
  isPublic = false,
  accept = "image/jpeg,image/png,image/webp",
  label = "Unggah Foto",
  className,
}: {
  value?: string | null;
  onChange: (url: string) => void;
  module: string;
  isPublic?: boolean;
  accept?: string;
  label?: string;
  className?: string;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("module", module);
      formData.append("isPublic", String(isPublic));

      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengunggah file.");
      }
      onChange(data.url);
      toast.success("File berhasil diunggah.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah file.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const isPdf = value?.toLowerCase().endsWith(".pdf");

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleFile}
      />
      {value ? (
        <div className="relative flex items-center gap-3 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-2 pr-8">
          {isPdf ? (
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#EBF1EC] text-[#5C7C67]">
              <FileText className="h-5 w-5" />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Preview"
              className="h-12 w-12 rounded-lg object-cover border border-[#E8DFD3]"
            />
          )}
          <div className="text-xs text-[#647068]">
            <p className="font-medium text-[#1F2421]">File terlampir</p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-[#5C7C67] hover:underline cursor-pointer"
            >
              Ganti file
            </button>
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Hapus file"
            className="absolute right-2 top-2 rounded-md p-1 text-[#647068] hover:bg-[#E8DFD3]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {uploading ? "Mengunggah..." : label}
        </Button>
      )}
    </div>
  );
}
