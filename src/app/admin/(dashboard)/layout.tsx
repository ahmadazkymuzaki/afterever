import { requireSuperAdminPage } from "@/lib/admin-auth";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { admin, user } = await requireSuperAdminPage();

  return (
    <AdminShell
      adminName={user.name}
      adminEmail={user.email}
      mfaEnabled={admin.mfaEnabled}
    >
      {children}
    </AdminShell>
  );
}
