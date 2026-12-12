import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoPageClient } from "@/components/public/demo-toolbar";
import { getDemoInvitationData } from "@/lib/invitations/demo-fixture";
import { resolveTemplateDefinition } from "@/lib/invitations/templates-registry";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const template = resolveTemplateDefinition(code);
  if (!template) {
    return {
      title: "Template Tidak Ditemukan",
    };
  }

  return {
    title: `Live Demo ${template.name} — ${template.categoryLabel}`,
    description: `Coba langsung Live Demo template undangan pernikahan digital ${template.name} (${template.categoryLabel}) di EverAfter. ${template.description}`,
    keywords: [
      ...template.seoKeywords,
      "undangan pernikahan digital",
      "EverAfter live demo",
    ],
    alternates: {
      canonical: `/demo/${template.code}`,
    },
    openGraph: {
      title: `Live Demo Undangan Digital ${template.name} | EverAfter`,
      description: template.description,
      type: "website",
    },
  };
}

export default async function PublicTemplateDemoPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const template = resolveTemplateDefinition(code);
  if (!template) {
    notFound();
  }

  const bundle = getDemoInvitationData(template);

  return (
    <DemoPageClient
      template={template}
      baseData={bundle.data}
      baseStudioConfig={bundle.studioConfig}
      personalizedGuest={bundle.personalizedGuest}
    />
  );
}
