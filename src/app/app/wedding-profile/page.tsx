import { requireWorkspacePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { WeddingProfileForm } from "@/components/app/wedding-profile-form";

export default async function WeddingProfilePage() {
  const { weddingProfile } = await requireWorkspacePage();

  if (!weddingProfile) {
    return null;
  }

  return (
    <div>
      <PageHeader
        title="Profil Pernikahan"
        description="Perbarui identitas kedua mempelai, jadwal acara, venue, adat, serta kategori pencatatan nikah."
      />
      <WeddingProfileForm
        initial={{
          ...weddingProfile,
          weddingDate: weddingProfile.weddingDate?.toISOString() ?? null,
          akadDate: weddingProfile.akadDate?.toISOString() ?? null,
          receptionDate: weddingProfile.receptionDate?.toISOString() ?? null,
        }}
      />
    </div>
  );
}
