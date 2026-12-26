import type { TemplateDefinition } from "./types";

/**
 * Redesigned templates that are still waiting for approval.
 *
 * Each entry is drawn only on the public demo page (/demo/[code]). The catalog, Studio and every
 * published invitation keep the registry definition, so no customer's invitation changes look until
 * the redesign is approved. To approve one, move its fields into the registry and delete it here.
 */
export const REDESIGN_PILOTS: Record<string, Partial<TemplateDefinition>> = {
  "javanese-heritage": {
    description:
      "Undangan sebagai pertunjukan wayang kulit: blencong dinyalakan, gunungan diangkat, lalu kisah kalian dimainkan sepasang wayang di atas kelir hingga fajar.",
    tagline: "Wayang Kulit, Blencong & Gunungan",
    isDark: false,
    renderEngine: "wayang-kelir",
    palette: {
      background: "#F0CB8E",
      surface: "#F7DFB3",
      primary: "#8E2A1B",
      secondary: "#5A3418",
      text: "#1C0E07",
      mutedText: "#4F3019",
      buttonBg: "#1C0E07",
      buttonText: "#F7DFB3",
      border: "#A8713A",
    },
    typography: { headingFont: "Forum", bodyFont: "Alegreya" },
    openingType: "cinematic-reveal",
    interactiveMode: "none",
    tags: ["Adat Jawa", "Wayang Kulit", "Gunungan", "Blencong"],
  },
  "vogue-wedding": {
    description:
      "Kalian jadi bintang sampul SAH, majalah yang hanya terbit sekali: tumpukan edisi jatuh ke meja, sampulnya dibalik, lalu nama besar bergeser di belakang foto.",
    tagline: "Majalah Mode Edisi Tunggal",
    renderEngine: "majalah-sah",
    palette: {
      background: "#FFFFFF",
      surface: "#FFFFFF",
      primary: "#D4004F",
      secondary: "#FFD21F",
      text: "#111111",
      mutedText: "#4A4A4A",
      buttonBg: "#111111",
      buttonText: "#FFFFFF",
      border: "#111111",
    },
    typography: { headingFont: "Bodoni Moda", bodyFont: "Archivo Narrow" },
    tags: ["Baru", "Majalah Mode", "Editorial", "Foto Besar"],
  },
};

export function isRedesignPilot(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(REDESIGN_PILOTS, code);
}

/** The template as the demo page should draw it: the pending redesign if there is one. */
export function withRedesignPilot(template: TemplateDefinition): TemplateDefinition {
  const pilot = REDESIGN_PILOTS[template.code];
  return pilot ? { ...template, ...pilot } : template;
}
