"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode, useEffect, useState } from "react";
import { detectWebGLSupport } from "@/lib/invitations/experience-3d/PerformanceManager";
import type {
  InvitationRenderData,
  PersonalizedGuestInfo,
  StudioCustomization,
  TemplateDefinition,
} from "@/lib/invitations/types";

const LazyExperienceEngine = dynamic(
  () => import("./ExperienceEngine").then((mod) => mod.ExperienceEngine),
  { ssr: false }
);

class ThreeErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; onError: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

interface MansionExperienceBoundaryProps {
  template: TemplateDefinition;
  data: InvitationRenderData;
  studioConfig: StudioCustomization;
  personalizedGuest?: PersonalizedGuestInfo | null;
  mode?: "demo" | "preview" | "live";
  contained?: boolean;
  onRequest2dFallback: (reason?: string) => void;
}

export function MansionExperienceBoundary({
  template,
  data,
  studioConfig,
  personalizedGuest,
  mode = "live",
  contained = false,
  onRequest2dFallback,
}: MansionExperienceBoundaryProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const support = detectWebGLSupport();
    if (!support.supported) {
      onRequest2dFallback(support.reason || "webgl-unsupported");
    }
  }, [onRequest2dFallback]);

  const coupleTitle = `${data.partner1FullName} & ${data.partner2FullName}`;

  if (!mounted) {
    return (
      <div
        className={
          contained
            ? "flex h-[560px] w-full flex-col items-center justify-center rounded-2xl bg-[#FAF6EE] p-6 text-center text-[#231F1A]"
            : "flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[#FAF6EE] p-6 text-center text-[#231F1A]"
        }
      >
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9C752F]">
          {template.name}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold">{coupleTitle}</h1>
        <p className="mt-2 text-xs text-[#6E6254]">Menyiapkan Royal Wedding Mansion 3D...</p>
      </div>
    );
  }

  return (
    <ThreeErrorBoundary onError={() => onRequest2dFallback("render-error")}>
      <LazyExperienceEngine
        data={data}
        studioConfig={studioConfig}
        personalizedGuest={personalizedGuest}
        mode={mode}
        contained={contained}
        onRequest2dFallback={onRequest2dFallback}
      />
    </ThreeErrorBoundary>
  );
}
