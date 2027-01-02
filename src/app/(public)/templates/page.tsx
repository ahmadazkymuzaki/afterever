import type { Metadata } from "next";
import { TemplateGalleryClient } from "@/components/public/template-gallery-client";
import { getTemplateDemoMap } from "@/lib/invitations/template-demo-service";
import { INVITATION_TEMPLATES, TEMPLATE_CATEGORIES } from "@/lib/invitations/templates-registry";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Galeri ${INVITATION_TEMPLATES.length} Template Undangan Pernikahan Digital & 3D Mansion`,
  description: `Jelajahi ${INVITATION_TEMPLATES.length} template undangan pernikahan digital interaktif EverAfter dalam ${TEMPLATE_CATEGORIES.length} kategori eksklusif, termasuk Royal Wedding Mansion 3D First-Person dan 20 koleksi Adventure & Nature.`,
  keywords: [
    "template undangan pernikahan digital",
    "undangan pernikahan 3d royal wedding mansion",
    "undangan pernikahan online gratis dan premium",
    "live demo undangan pernikahan interaktif",
    "EverAfter templates",
  ],
};

export default async function PublicTemplatesPage() {
  const demoMap = await getTemplateDemoMap();
  return <TemplateGalleryClient demoMap={demoMap} />;
}
