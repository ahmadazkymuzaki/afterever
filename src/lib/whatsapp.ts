import { normalizeWhatsAppPhone } from "@/lib/utils";

export interface InvitationTemplateVars {
  guest_name: string;
  partner_1: string;
  partner_2: string;
  wedding_date: string;
  venue: string;
  invitation_url: string;
}

export function renderInvitationMessage(
  templateBody: string,
  vars: InvitationTemplateVars
): string {
  return templateBody
    .replaceAll("{{guest_name}}", vars.guest_name)
    .replaceAll("{{partner_1}}", vars.partner_1)
    .replaceAll("{{partner_2}}", vars.partner_2)
    .replaceAll("{{wedding_date}}", vars.wedding_date)
    .replaceAll("{{venue}}", vars.venue)
    .replaceAll("{{invitation_url}}", vars.invitation_url);
}

/**
 * Generates an official WhatsApp Click-to-Chat URL (https://wa.me/...).
 */
export function buildWhatsAppClickToChatUrl(
  phone: string | null | undefined,
  message: string
): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

export function isWhatsAppCloudConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_CLOUD_API_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID
  );
}
