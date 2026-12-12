import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";
import { GalleryClient } from "@/components/app/gallery-client";

export default async function GalleryPage() {
  const { workspace } = await requireWorkspacePage();

  const albums = await prisma.galleryAlbum.findMany({
    where: { workspaceId: workspace.id },
    include: { photos: { orderBy: { createdAt: "desc" } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Galeri & Dokumentasi Privat"
        description="Simpan foto dan video prewedding, persiapan, hingga hari pernikahan dalam ruang galeri pribadi berdua."
      />
      <GalleryClient initialAlbums={albums} />
    </div>
  );
}
