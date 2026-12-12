import type { Metadata } from "next";
import { TemplateGalleryClient } from "@/components/public/template-gallery-client";

export const metadata: Metadata = {
  title: "Galeri 121 Template Undangan Pernikahan Digital & 3D Mansion",
  description:
    "Jelajahi 121 template undangan pernikahan digital interaktif EverAfter dalam 22 kategori eksklusif, termasuk Royal Wedding Mansion 3D First-Person dan 20 koleksi Adventure & Nature.",
  keywords: [
    "template undangan pernikahan digital",
    "undangan pernikahan 3d royal wedding mansion",
    "undangan pernikahan online gratis dan premium",
    "live demo undangan pernikahan interaktif",
    "EverAfter templates",
  ],
};

export default function PublicTemplatesPage() {
  return <TemplateGalleryClient />;
}
