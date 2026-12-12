import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { DocumentsClient } from "@/components/app/documents-client";

export default async function DocumentsPage() {
  const { workspace } = await requireWorkspacePage();

  const docs = await prisma.weddingDocument.findMany({
    where: { workspaceId: workspace.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return (
    <div>
      <PageHeader
        title="Dokumen Pernikahan (KUA / Dukcapil)"
        description="Kelola checklist persyaratan resmi pernikahan Indonesia beserta penyimpanan berkas privat."
      />
      <DocumentsClient
        initialDocuments={docs.map((d) => ({
          id: d.id,
          workflowType: d.workflowType,
          name: d.name,
          description: d.description,
          responsiblePerson: d.responsiblePerson,
          deadline: d.deadline?.toISOString() ?? null,
          status: d.status,
          fileUrl: d.fileUrl,
          notes: d.notes,
        }))}
      />
    </div>
  );
}
