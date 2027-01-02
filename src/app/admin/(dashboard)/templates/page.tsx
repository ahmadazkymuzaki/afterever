import { prisma } from "@/lib/prisma";
import { INVITATION_TEMPLATES, TEMPLATE_CATEGORIES } from "@/lib/invitations/templates-registry";
import { getTemplateDemoMap } from "@/lib/invitations/template-demo-service";
import { PageHeader } from "@/components/ui/page-header";
import { AdminTemplatesClient } from "@/components/admin/admin-templates-client";

export const dynamic = "force-dynamic";

export default async function AdminTemplatesDemoPage() {
  const [demoMap, assetAgg] = await Promise.all([
    getTemplateDemoMap(true),
    prisma.platformDemoAsset.aggregate({
      _count: { id: true },
      _sum: { sizeBytes: true },
    }),
  ]);

  const templates = INVITATION_TEMPLATES.map((t) => ({
    code: t.code,
    name: t.name,
    categoryId: t.categoryId,
    categoryLabel: t.categoryLabel,
    isPremium: t.isPremium,
    isNew: t.isNew,
    renderEngine: t.renderEngine,
    palette: t.palette,
  }));

  const categories = TEMPLATE_CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
  }));

  return (
    <div>
      <PageHeader
        title="Template Undangan &amp; Foto Demo"
        description="Unggah dan atur seluruh foto demo (Default Global maupun khusus per template) langsung dari Super Admin tanpa menggunakan foto statis dari folder /public."
      />
      <AdminTemplatesClient
        templates={templates}
        categories={categories}
        initialDemoMap={demoMap}
        initialStats={{
          totalAssets: assetAgg._count.id,
          totalBytes: assetAgg._sum.sizeBytes ?? 0,
        }}
      />
    </div>
  );
}
