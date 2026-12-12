"use client";

import { useMemo } from "react";
import { InvitationRenderer } from "@/components/invitations/invitation-renderer";
import { resolveTemplateOrDefault } from "@/lib/invitations/templates-registry";
import {
  DEFAULT_STUDIO_CUSTOMIZATION,
  type InvitationRenderData,
  type PersonalizedGuestInfo,
  type StudioCustomization,
} from "@/lib/invitations/types";

export interface PublicInvitationData extends InvitationRenderData {
  studioConfig?: StudioCustomization;
}

export function PublicInvitationView({
  data,
  personalizedGuest,
  onlyRsvp = false,
}: {
  data: PublicInvitationData;
  personalizedGuest?: PersonalizedGuestInfo | null;
  onlyRsvp?: boolean;
}) {
  const template = useMemo(
    () => resolveTemplateOrDefault(data.templateCode),
    [data.templateCode]
  );

  const studioConfig = data.studioConfig ?? DEFAULT_STUDIO_CUSTOMIZATION;

  return (
    <InvitationRenderer
      template={template}
      data={data}
      studioConfig={studioConfig}
      personalizedGuest={personalizedGuest}
      mode="live"
      onlyRsvp={onlyRsvp}
    />
  );
}
