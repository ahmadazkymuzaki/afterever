import type { Metadata } from "next";
import { TemplateGalleryClient } from "@/components/public/template-gallery-client";
import { getTemplateDemoMap } from "@/lib/invitations/template-demo-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Galeri Template Undangan Pernikahan Digital Eksklusif — EverAfter",
  description:
    "Jelajahi koleksi kurasi template undangan pernikahan digital interaktif EverAfter dengan desain bespoke, tipografi elegan, dan pengalaman mobile-first.",
  keywords: [
    "template undangan pernikahan digital",
    "undangan pernikahan elegan grey",
    "undangan pernikahan online gratis dan premium",
    "live demo undangan pernikahan interaktif",
    "EverAfter templates",
  ],
};

export default async function PublicTemplatesPage() {
  const demoMap = await getTemplateDemoMap();
  return <TemplateGalleryClient demoMap={demoMap} />;
}
