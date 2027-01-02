import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoPageClient } from "@/components/public/demo-toolbar";
import { getDemoInvitationData } from "@/lib/invitations/demo-fixture";
import { getTemplateDemoMap } from "@/lib/invitations/template-demo-service";
import { resolveTemplateDefinition } from "@/lib/invitations/templates-registry";
import { withRedesignPilot } from "@/lib/invitations/redesign-pilots";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const found = resolveTemplateDefinition(code);
  const template = found ? withRedesignPilot(found) : null;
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
  const found = resolveTemplateDefinition(code);
  const template = found ? withRedesignPilot(found) : null;
  if (!template) {
    notFound();
  }

  const demoMap = await getTemplateDemoMap();
  const bundle = getDemoInvitationData(template, demoMap);

  return (
    <DemoPageClient
      template={template}
      baseData={bundle.data}
      baseStudioConfig={bundle.studioConfig}
      personalizedGuest={bundle.personalizedGuest}
    />
  );
}
