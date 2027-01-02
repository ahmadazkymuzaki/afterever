import { EVERAFTER_ORIGINAL_TRACKS } from "./music-library";
import type {
  OpeningAnimationType,
  TemplateCategoryId,
  TemplateCategoryMeta,
  TemplateDefinition,
} from "./types";

export const SIGNATURE_EDITORIAL_CATEGORY_META: TemplateCategoryMeta = {
  id: "signature-editorial",
  code: "A",
  label: "Signature Editorial",
  shortLabel: "Signature",
  description:
    "Koleksi template undangan digital eksklusif dengan desain bespoke, tipografi kurasi, dan pengalaman mobile-first interaktif.",
  badgeColor: "#928573",
  collection: "signature",
  designStyle: "luxury",
};

export const TEMPLATE_CATEGORIES: TemplateCategoryMeta[] = [
  SIGNATURE_EDITORIAL_CATEGORY_META,
];

export const OPENING_LABELS: Record<
  OpeningAnimationType,
  { label: string; description: string }
> = {
  "envelope-opening": {
    label: "Envelope Opening",
    description: "Amplop elegan bersegel lilin terbuka lembut",
  },
  "curtain-reveal": {
    label: "Curtain Reveal",
    description: "Tirai beludru terbuka dari tengah ke samping",
  },
  "book-opening": {
    label: "Book Opening",
    description: "Sampul buku cerita cinta terbuka dalam perspektif 3D",
  },
  "royal-gate": {
    label: "Royal Gate",
    description: "Gerbang ukiran kerajaan terbuka megah",
  },
  "cinematic-reveal": {
    label: "Cinematic Reveal",
    description: "Pembuka widescreen layaknya pemutaran perdana film",
  },
  "floral-reveal": {
    label: "Floral Reveal",
    description: "Rangkaian bunga membuka dengan kelopak melayang",
  },
  "glass-reveal": {
    label: "Glass Reveal",
    description: "Lensa kaca frosted memudar menampilkan undangan",
  },
  "pixel-world": {
    label: "Interactive World",
    description: "Gerbang desa taman interaktif yang memikat",
  },
  "3d-door": {
    label: "3D Heritage Door",
    description: "Pintu ganda berukir klasik terbuka dalam efek 3D",
  },
  "paper-unfold": {
    label: "Paper Unfold",
    description: "Lipatan kertas surat editorial membuka halus",
  },
  "sunrise-reveal": {
    label: "Sunrise Reveal",
    description: "Pendar fajar keemasan menyingsing perlahan di ufuk pegunungan",
  },
  "mountain-gate": {
    label: "Mountain Gate",
    description: "Gerbang panorama alam terbuka menuju lanskap destinasi",
  },
  "adventure-journal": {
    label: "Adventure Journal",
    description: "Sampul jurnal perjalanan cinta editorial berfoto penuh",
  },
  "cinematic-fade": {
    label: "Cinematic Fade",
    description: "Transisi sinematik widescreen penuh ketenangan dan kedalaman",
  },
  "floating-photo-reveal": {
    label: "Floating Photo Reveal",
    description: "Kartu foto mengambang dengan bayangan lembut dan bingkai tipis",
  },
  "layered-paper-opening": {
    label: "Layered Paper Opening",
    description: "Lapisan kertas gading bertekstur halus terbuka berurutan",
  },
  "starfield-reveal": {
    label: "Starfield Reveal",
    description: "Tabir bintang malam & konstelasi cahaya terbelah lembut",
  },
  "watercolor-reveal": {
    label: "Watercolor Reveal",
    description: "Sapuan cat air pastel bermekaran membuka kanvas cerita",
  },
  "vintage-postcard-opening": {
    label: "Vintage Postcard",
    description: "Kartu pos klasik berstempel tanggal & segel prangko terangkat",
  },
  "luxury-frame-reveal": {
    label: "Luxury Frame Reveal",
    description: "Bingkai garis ganda berlapis emas terbuka presisi",
  },
};

export type EverAfterMusicTrack = {
  id: string;
  url: string;
  title: string;
  mood: string;
  durationLabel: string;
};

export const EVERAFTER_MUSIC_LIBRARY = EVERAFTER_ORIGINAL_TRACKS;

const VALID_LIBRARY_MUSIC_URLS = new Set(EVERAFTER_ORIGINAL_TRACKS.map((t) => t.url));

export function isValidLibraryMusicUrl(url?: string | null): boolean {
  if (!url) return false;
  return VALID_LIBRARY_MUSIC_URLS.has(url.trim());
}

export interface StudioColorPreset {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  buttonColor: string;
}

export const STUDIO_COLOR_PRESETS: StudioColorPreset[] = [
  {
    id: "elegan-taupe",
    name: "Elegan Grey Taupe",
    primaryColor: "#928573",
    secondaryColor: "#6A5D4C",
    backgroundColor: "#E1D6C7",
    textColor: "#231F1D",
    buttonColor: "#928573",
  },
  {
    id: "everafter-sage",
    name: "EverAfter Sage Ivory",
    primaryColor: "#4D6B57",
    secondaryColor: "#B08D57",
    backgroundColor: "#F6F7F4",
    textColor: "#1F2421",
    buttonColor: "#4D6B57",
  },
  {
    id: "midnight-gold",
    name: "Midnight Obsidian Gold",
    primaryColor: "#D4AF37",
    secondaryColor: "#8C6D23",
    backgroundColor: "#0E0D0B",
    textColor: "#F6F1E6",
    buttonColor: "#D4AF37",
  },
  {
    id: "royal-burgundy",
    name: "Royal Burgundy Rose",
    primaryColor: "#E2B49A",
    secondaryColor: "#7E273A",
    backgroundColor: "#280D14",
    textColor: "#FDF6F2",
    buttonColor: "#D99F84",
  },
  {
    id: "ivory-editorial",
    name: "Ivory Espresso Editorial",
    primaryColor: "#231F1D",
    secondaryColor: "#9E8774",
    backgroundColor: "#FCFBF8",
    textColor: "#1E1B18",
    buttonColor: "#231F1D",
  },
  {
    id: "islamic-emerald",
    name: "Emerald Brass Heritage",
    primaryColor: "#D4AF37",
    secondaryColor: "#1F6E5A",
    backgroundColor: "#0D2B24",
    textColor: "#F8F6EE",
    buttonColor: "#D4AF37",
  },
  {
    id: "blush-pearl",
    name: "Blush Romantic Silk",
    primaryColor: "#A95567",
    secondaryColor: "#D49AA4",
    backgroundColor: "#FDF3F5",
    textColor: "#2E1B20",
    buttonColor: "#A95567",
  },
  {
    id: "terracotta-clay",
    name: "Terracotta Sunset",
    primaryColor: "#A84E32",
    secondaryColor: "#D29269",
    backgroundColor: "#F8F0E8",
    textColor: "#2C1D16",
    buttonColor: "#A84E32",
  },
  {
    id: "ocean-aegean",
    name: "Ocean Breeze Horizon",
    primaryColor: "#245C7A",
    secondaryColor: "#6CA6C1",
    backgroundColor: "#F2F8FA",
    textColor: "#152B36",
    buttonColor: "#245C7A",
  },
  {
    id: "javanese-sogan",
    name: "Sogan Karaton Gold",
    primaryColor: "#D5A853",
    secondaryColor: "#7E522B",
    backgroundColor: "#1F140E",
    textColor: "#FAF2E4",
    buttonColor: "#D5A853",
  },
];

export interface StudioFontPairing {
  id: string;
  label: string;
  headingFont: string;
  bodyFont: string;
  character: string;
}

export const STUDIO_FONT_PAIRINGS: StudioFontPairing[] = [
  {
    id: "playfair-classic",
    label: "Playfair Display + Playfair Display",
    headingFont: "Playfair Display",
    bodyFont: "Playfair Display",
    character: "Elegan Grey Classic Serif",
  },
  {
    id: "cormorant-jakarta",
    label: "Cormorant Garamond + Plus Jakarta Sans",
    headingFont: "Cormorant Garamond",
    bodyFont: "Plus Jakarta Sans",
    character: "Timeless Romantic Editorial",
  },
  {
    id: "playfair-dmsans",
    label: "Playfair Display + DM Sans",
    headingFont: "Playfair Display",
    bodyFont: "DM Sans",
    character: "High-Fashion Magazine",
  },
  {
    id: "cinzel-lora",
    label: "Cinzel + Lora",
    headingFont: "Cinzel",
    bodyFont: "Lora",
    character: "Royal Heritage & Classic Crest",
  },
  {
    id: "greatvibes-lora",
    label: "Great Vibes + Lora",
    headingFont: "Great Vibes",
    bodyFont: "Lora",
    character: "Kaligrafi Puitis & Lembut",
  },
  {
    id: "grotesk-dmsans",
    label: "Space Grotesk + DM Sans",
    headingFont: "Space Grotesk",
    bodyFont: "DM Sans",
    character: "Modern Futuristik & Bersih",
  },
  {
    id: "lora-jakarta",
    label: "Lora + Plus Jakarta Sans",
    headingFont: "Lora",
    bodyFont: "Plus Jakarta Sans",
    character: "Storybook & Jurnal Hangat",
  },
  {
    id: "cinzel-jakarta",
    label: "Cinzel + Plus Jakarta Sans",
    headingFont: "Cinzel",
    bodyFont: "Plus Jakarta Sans",
    character: "Luxury Modern Monogram",
  },
  {
    id: "playfair-lora",
    label: "Playfair Display + Lora",
    headingFont: "Playfair Display",
    bodyFont: "Lora",
    character: "Sastra Klasik & Vintage",
  },
  {
    id: "cormorant-montserrat",
    label: "Cormorant Garamond + Montserrat",
    headingFont: "Cormorant Garamond",
    bodyFont: "Montserrat",
    character: "Luxury Gala & Kemewahan Modern",
  },
  {
    id: "bodoni-lato",
    label: "Bodoni Moda + Lato",
    headingFont: "Bodoni Moda",
    bodyFont: "Lato",
    character: "Romantic Couture & High Contrast",
  },
  {
    id: "cormorant-manrope",
    label: "Cormorant Garamond + Manrope",
    headingFont: "Cormorant Garamond",
    bodyFont: "Manrope",
    character: "Islamic Elegance & Bersih Teduh",
  },
];

export const ELEGAN_GREY_TEMPLATE: TemplateDefinition = {
  code: "elegan-grey",
  name: "Elegan Grey",
  categoryId: "signature-editorial",
  categoryLabel: "Signature Editorial",
  description:
    "Undangan mobile-first bernuansa taupe & marmer klasik: sampul penuh dengan sapaan personal, marquee foto prewedding bergerak, potret lengkung The Groom & The Bride, kartu acara bertumpuk, timeline susunan acara SVG, amplop digital kartu chip, serta navigasi bawah dengan auto-scroll.",
  tagline: "Taupe Marble Arch, Infinite Marquee & Auto-Scroll Pill Nav",
  isPremium: false,
  isDark: false,
  isNew: true,
  collection: "signature",
  designStyle: "luxury",
  experienceMode: "2d-scroll",
  renderEngine: "elegan-grey",
  motionPreset: "elegant",
  sectionTransition: "fade-up",
  palette: {
    background: "#E1D6C7",
    surface: "#FFFFFF",
    primary: "#928573",
    secondary: "#6A5D4C",
    text: "#231F1D",
    mutedText: "#6A5D4C",
    buttonBg: "#928573",
    buttonText: "#FFFFFF",
    border: "#B3A99C",
  },
  typography: {
    headingFont: "Playfair Display",
    bodyFont: "Playfair Display",
    scriptFont: "Allura",
  },
  openingType: "envelope-opening",
  interactiveMode: "none",
  heroVariant: "centered-arch",
  coupleVariant: "side-by-side-arch",
  galleryVariant: "editorial-grid",
  navVariant: "floating-pill",
  ornamentPack: "editorial-lines",
  ambientEffect: "none",
  defaultMusicTrackId: "everafter-lib:eternal-vow",
  tags: ["Elegan Grey", "Taupe Marble", "Arch Portrait", "Auto Scroll", "Marquee"],
  seoKeywords: [
    "undangan digital elegan grey",
    "undangan pernikahan taupe marble arch",
    "undangan digital auto scroll elegan",
  ],
};

export const INVITATION_TEMPLATES: TemplateDefinition[] = [
  ELEGAN_GREY_TEMPLATE,
];

export const TEMPLATE_BY_CODE = new Map<string, TemplateDefinition>(
  INVITATION_TEMPLATES.map((t) => [t.code, t])
);

const TEMPLATE_ALIASES: Record<string, string> = {
  "classic-ivory": "elegan-grey",
  "sage-botanical": "elegan-grey",
  "modern-editorial": "elegan-grey",
  "sage-garden": "elegan-grey",
  "ivory-editorial": "elegan-grey",
  "midnight-gold": "elegan-grey",
  "interactive-village": "elegan-grey",
};

/**
 * Resolves any template code (or legacy alias) into a canonical TemplateDefinition.
 * Returns null if unknown (strict 404 handling for `/demo/[code]`).
 */
export function resolveTemplateDefinition(code?: string | null): TemplateDefinition | null {
  if (!code) return null;
  const normalized = code.trim().toLowerCase();
  const direct = TEMPLATE_BY_CODE.get(normalized);
  if (direct) return direct;
  const aliasTarget = TEMPLATE_ALIASES[normalized];
  if (aliasTarget) {
    return TEMPLATE_BY_CODE.get(aliasTarget) ?? null;
  }
  return null;
}

/**
 * Safe resolver with fallback to `elegan-grey` for existing live invitations.
 */
export function resolveTemplateOrDefault(code?: string | null): TemplateDefinition {
  return resolveTemplateDefinition(code) ?? ELEGAN_GREY_TEMPLATE;
}

export function getTemplatesByCategory(categoryId: TemplateCategoryId): TemplateDefinition[] {
  return INVITATION_TEMPLATES.filter((t) => t.categoryId === categoryId);
}
