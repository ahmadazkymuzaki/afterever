"use client";

import { useMemo, useState } from "react";
import { Download, FolderPlus, Image as ImageIcon, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FileUploadField } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface GalleryPhotoDTO {
  id: string;
  albumId: string;
  url: string;
  mediaType: string;
  caption: string | null;
}

export interface GalleryAlbumDTO {
  id: string;
  name: string;
  albumType: string;
  description: string | null;
  photos: GalleryPhotoDTO[];
}

export function GalleryClient({
  initialAlbums,
}: {
  initialAlbums: GalleryAlbumDTO[];
}) {
  const [albums, setAlbums] = useState<GalleryAlbumDTO[]>(initialAlbums);
  const [selectedAlbumId, setSelectedAlbumId] = useState(
    initialAlbums[0]?.id ?? "ALL"
  );

  // Create Album
  const [albumModal, setAlbumModal] = useState(false);
  const [albumName, setAlbumName] = useState("");
  const [albumType, setAlbumType] = useState("CUSTOM");
  const [savingAlbum, setSavingAlbum] = useState(false);

  // Upload Photo/Video
  const [photoModal, setPhotoModal] = useState(false);
  const [targetAlbumId, setTargetAlbumId] = useState(initialAlbums[0]?.id ?? "");
  const [photoUrl, setPhotoUrl] = useState("");
  const [mediaType, setMediaType] = useState<"IMAGE" | "VIDEO">("IMAGE");
  const [caption, setCaption] = useState("");
  const [savingPhoto, setSavingPhoto] = useState(false);

  // Preview lightbox
  const [previewPhoto, setPreviewPhoto] = useState<GalleryPhotoDTO | null>(null);

  const displayedPhotos = useMemo(() => {
    if (selectedAlbumId === "ALL") {
      return albums.flatMap((a) => a.photos);
    }
    return albums.find((a) => a.id === selectedAlbumId)?.photos ?? [];
  }, [albums, selectedAlbumId]);

  async function handleCreateAlbum(e: React.FormEvent) {
    e.preventDefault();
    setSavingAlbum(true);
    try {
      const res = await fetch("/api/gallery/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: albumName, albumType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAlbums((prev) => [...prev, data.album]);
      setSelectedAlbumId(data.album.id);
      setTargetAlbumId(data.album.id);
      setAlbumName("");
      setAlbumModal(false);
      toast.success("Album dibuat.");
    } catch {
      toast.error("Gagal membuat album.");
    } finally {
      setSavingAlbum(false);
    }
  }

  async function handleAddPhoto(e: React.FormEvent) {
    e.preventDefault();
    if (!photoUrl || !targetAlbumId) {
      toast.error("Pilih album dan unggah file media.");
      return;
    }
    setSavingPhoto(true);
    try {
      const res = await fetch("/api/gallery/photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          albumId: targetAlbumId,
          url: photoUrl,
          mediaType,
          caption: caption || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAlbums((prev) =>
        prev.map((a) =>
          a.id === targetAlbumId
            ? { ...a, photos: [data.photo, ...a.photos] }
            : a
        )
      );
      setPhotoUrl("");
      setCaption("");
      setPhotoModal(false);
      toast.success("Media disimpan ke galeri privat.");
    } catch {
      toast.error("Gagal menyimpan media.");
    } finally {
      setSavingPhoto(false);
    }
  }

  async function handleDeletePhoto(photoId: string, albumId: string) {
    const res = await fetch(`/api/gallery/photos/${photoId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setAlbums((prev) =>
        prev.map((a) =>
          a.id === albumId
            ? { ...a, photos: a.photos.filter((p) => p.id !== photoId) }
            : a
        )
      );
      toast.success("Foto dihapus.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedAlbumId("ALL")}
            className={cn(
              "rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer",
              selectedAlbumId === "ALL"
                ? "bg-[#5C7C67] text-white"
                : "border border-[#E8DFD3] bg-white text-[#647068]"
            )}
          >
            Semua Album
          </button>
          {albums.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedAlbumId(a.id)}
              className={cn(
                "rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer",
                selectedAlbumId === a.id
                  ? "bg-[#5C7C67] text-white"
                  : "border border-[#E8DFD3] bg-white text-[#647068]"
              )}
            >
              {a.name} ({a.photos.length})
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setAlbumModal(true)}>
            <FolderPlus className="h-4 w-4" />
            Album Baru
          </Button>
          <Button size="sm" onClick={() => setPhotoModal(true)}>
            <Plus className="h-4 w-4" />
            Unggah Foto / Video
          </Button>
        </div>
      </div>

      {displayedPhotos.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="Album Galeri Masih Kosong"
          description="Simpan dokumentasi prewedding, proses persiapan, fitting, dan momen hari-H secara privat bersama pasangan."
          action={
            <Button onClick={() => setPhotoModal(true)}>
              <Plus className="h-4 w-4" />
              Unggah Dokumentasi Pertama
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {displayedPhotos.map((p) => (
            <Card key={p.id} className="overflow-hidden">
              {p.mediaType === "VIDEO" ? (
                <video
                  src={p.url}
                  controls
                  className="h-48 w-full bg-black object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.url}
                  alt={p.caption ?? "Dokumentasi"}
                  onClick={() => setPreviewPhoto(p)}
                  className="h-48 w-full cursor-pointer object-cover transition-transform hover:scale-[1.02]"
                />
              )}
              <div className="flex items-center justify-between p-3 text-xs">
                <span className="truncate text-[#647068]">
                  {p.caption || "Dokumentasi Pernikahan"}
                </span>
                <div className="flex items-center gap-1">
                  <a
                    href={p.url}
                    download
                    className="rounded-lg p-1.5 text-[#5C7C67] hover:bg-[#F3EFEA]"
                    title="Unduh"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(p.id, p.albumId)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-[#F3EFEA] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* New Album Modal */}
      <Dialog open={albumModal} onOpenChange={setAlbumModal}>
        <DialogContent onClose={() => setAlbumModal(false)}>
          <DialogHeader>
            <DialogTitle>Buat Album Galeri Baru</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAlbum} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Album *</Label>
              <Input
                required
                value={albumName}
                onChange={(e) => setAlbumName(e.target.value)}
                placeholder="Contoh: Lamaran & Pengajian"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kategori Album</Label>
              <Select
                value={albumType}
                onChange={(e) => setAlbumType(e.target.value)}
              >
                <option value="PREWEDDING">Prewedding</option>
                <option value="PREPARATION">Persiapan</option>
                <option value="WEDDING_DAY">Hari Pernikahan</option>
                <option value="CUSTOM">Lainnya</option>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAlbumModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingAlbum}>
                Buat Album
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upload Photo Modal */}
      <Dialog open={photoModal} onOpenChange={setPhotoModal}>
        <DialogContent onClose={() => setPhotoModal(false)}>
          <DialogHeader>
            <DialogTitle>Unggah Foto / Video ke Galeri Privat</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddPhoto} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Pilih Album</Label>
              <Select
                value={targetAlbumId}
                onChange={(e) => setTargetAlbumId(e.target.value)}
              >
                {albums.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tipe Media</Label>
              <Select
                value={mediaType}
                onChange={(e) =>
                  setMediaType(e.target.value as "IMAGE" | "VIDEO")
                }
              >
                <option value="IMAGE">Foto (JPG/PNG/WEBP)</option>
                <option value="VIDEO">Video (MP4/WEBM)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>File Media</Label>
              <FileUploadField
                module="GALLERY"
                accept={
                  mediaType === "VIDEO"
                    ? "video/mp4,video/webm,video/quicktime"
                    : "image/jpeg,image/png,image/webp,image/gif"
                }
                value={photoUrl}
                onChange={setPhotoUrl}
                label="Pilih File Media"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Keterangan (Opsional)</Label>
              <Input
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPhotoModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingPhoto}>
                Simpan ke Album
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Lightbox Preview */}
      <Dialog
        open={Boolean(previewPhoto)}
        onOpenChange={(open) => !open && setPreviewPhoto(null)}
      >
        <DialogContent
          onClose={() => setPreviewPhoto(null)}
          className="max-w-3xl"
        >
          {previewPhoto && (
            <div className="space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewPhoto.url}
                alt={previewPhoto.caption ?? "Preview"}
                className="max-h-[75vh] w-full rounded-xl object-contain"
              />
              {previewPhoto.caption && (
                <p className="text-center text-sm text-[#647068]">
                  {previewPhoto.caption}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
