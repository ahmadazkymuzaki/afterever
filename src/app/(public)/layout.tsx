import { PublicNavbar } from "@/components/public/public-navbar";
import { PublicFooter } from "@/components/public/public-footer";
import { PublicMotion } from "@/components/public/landing-motion";
import { RevealGroup } from "@/components/motion/reveal";
import { INVITATION_TEMPLATES } from "@/lib/invitations/templates-registry";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#FAF8F5]">
      <PublicMotion />
      <PublicNavbar templateCount={INVITATION_TEMPLATES.length} />
      {/* Light staged reveal for every public page; sections with their own RevealGroup keep theirs. */}
      <RevealGroup as="main" auto kind="fade" className="flex-1">
        {children}
      </RevealGroup>
      <PublicFooter />
    </div>
  );
}
