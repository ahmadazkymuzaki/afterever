export type CoreCategoryId =
  | "luxury-elegant"
  | "minimalist-editorial"
  | "floral-botanical"
  | "romantic-pastel"
  | "traditional-indonesia"
  | "islamic-wedding"
  | "rustic-earth"
  | "modern-futuristic"
  | "cinematic-artistic"
  | "nature-destination";

export type ExpansionCategoryId =
  | "ultra-luxury-royal"
  | "modern-editorial-fashion"
  | "romantic-cinematic"
  | "luxury-floral-garden"
  | "futuristic-digital-luxury"
  | "indonesian-heritage-premium"
  | "islamic-luxury-spiritual"
  | "destination-nature-luxury"
  | "artistic-creative-experience"
  | "premium-interactive-immersive";

export type AdventureCategoryId = "adventure-nature";

export type Immersive3DCategoryId = "immersive-3d-world";

export type SignatureCategoryId = "signature-editorial";

export type TemplateCategoryId =
  | CoreCategoryId
  | ExpansionCategoryId
  | AdventureCategoryId
  | Immersive3DCategoryId
  | SignatureCategoryId;

export type DesignStyleId =
  | "luxury"
  | "editorial"
  | "cinematic"
  | "floral"
  | "futuristic"
  | "heritage"
  | "islamic"
  | "destination"
  | "artistic"
  | "interactive";

export type OpeningAnimationType =
  | "envelope-opening"
  | "curtain-reveal"
  | "book-opening"
  | "royal-gate"
  | "cinematic-reveal"
  | "floral-reveal"
  | "glass-reveal"
  | "pixel-world"
  | "3d-door"
  | "paper-unfold"
  | "sunrise-reveal"
  | "mountain-gate"
  | "adventure-journal"
  | "cinematic-fade"
  | "floating-photo-reveal"
  | "layered-paper-opening"
  | "starfield-reveal"
  | "watercolor-reveal"
  | "vintage-postcard-opening"
  | "luxury-frame-reveal";

export type MotionPresetId =
  | "elegant"
  | "luxury"
  | "romantic"
  | "cinematic"
  | "minimal"
  | "floral"
  | "islamic"
  | "nature"
  | "adventure"
  | "modern";

export type ScrollRevealType =
  | "fade"
  | "slide-up"
  | "slide-side"
  | "stagger"
  | "image-mask"
  | "text-line"
  | "parallax"
  | "scale"
  | "blur-focus"
  | "timeline";

export type TextAnimationType =
  | "letter-reveal"
  | "line-reveal"
  | "word-stagger"
  | "elegant-fade"
  | "tracking-expand";

export type GalleryAnimationType =
  | "masonry-stagger"
  | "mask-zoom"
  | "polaroid-fan"
  | "film-glide"
  | "clean-fade";

export type StoryLayoutStyle = "editorial" | "polaroid" | "journal" | "cinematic";

export type InteractiveExperienceType =
  | "none"
  | "interactive-village"
  | "heritage-gate-3d"
  | "glass-garden"
  | "cinematic-reel"
  | "love-storybook"
  | "celestial-orbit"
  | "royal-seal"
  | "editorial-lookbook"
  | "islamic-arch"
  | "destination-guide"
  | "letter-fold"
  | "story-cards"
  | "love-museum"
  | "vintage-postcard"
  | "paper-theatre"
  | "enchanted-forest"
  | "floating-island"
  | "forever-universe"
  | "mountain-journey"
  | "summit-reveal"
  | "camp-under-stars"
  | "adventure-journal"
  | "sunrise-experience"
  | "nature-parallax";

export type HeroLayoutVariant =
  | "centered-arch"
  | "split-editorial"
  | "fullbleed-cinema"
  | "monogram-crest"
  | "polaroid-collage"
  | "glass-floating"
  | "layered-heritage"
  | "horizon-coastal"
  | "palace-gate"
  | "museum-frame"
  | "postcard-stamp"
  | "floating-island"
  | "cinematic-landscape"
  | "floating-photo-editorial"
  | "magazine-cover"
  | "travel-journal"
  | "layered-collage"
  | "vertical-editorial";

export type CoupleLayoutVariant =
  | "side-by-side-arch"
  | "editorial-asymmetric"
  | "overlapping-cards"
  | "ornate-medallions"
  | "minimal-timeline"
  | "film-portraits";

export type GalleryLayoutVariant =
  | "masonry"
  | "filmstrip"
  | "editorial-grid"
  | "polaroid-deck"
  | "arched-showcase";

export type NavStyleVariant =
  | "floating-pill"
  | "docked-glass"
  | "minimal-underline"
  | "ornate-gold"
  | "dark-cinema"
  | "botanical-soft";

export type OrnamentPackId =
  | "art-deco-gold"
  | "editorial-lines"
  | "watercolor-floral"
  | "pastel-lace"
  | "javanese-gunungan"
  | "sundanese-siger"
  | "batik-parang"
  | "minang-gadang"
  | "bali-candi"
  | "islamic-geometry"
  | "rustic-pampas"
  | "aurora-orbital"
  | "cinema-35mm"
  | "tropical-coast"
  | "lampung-siger"
  | "paris-filigree"
  | "santorini-dome"
  | "neon-prism"
  | "diamond-facet"
  | "chandelier-royal"
  | "mountain-ridge"
  | "botanical-mist";

export type ShadowIntensity = "soft" | "balanced" | "elevated";

export function getEditorialShadowCss(
  intensity: ShadowIntensity = "balanced",
  kind: "ambient" | "float" | "photo" = "ambient"
): string {
  if (kind === "photo") {
    return intensity === "soft"
      ? "0 6px 18px rgba(0, 0, 0, 0.08)"
      : intensity === "elevated"
        ? "0 12px 32px rgba(0, 0, 0, 0.16)"
        : "0 8px 24px rgba(0, 0, 0, 0.12)";
  }
  if (kind === "float") {
    return intensity === "soft"
      ? "0 2px 10px rgba(25, 30, 25, 0.03), 0 14px 36px rgba(25, 30, 25, 0.06)"
      : intensity === "elevated"
        ? "0 6px 16px rgba(25, 30, 25, 0.055), 0 24px 58px rgba(25, 30, 25, 0.11)"
        : "0 4px 12px rgba(25, 30, 25, 0.04), 0 20px 50px rgba(25, 30, 25, 0.08)";
  }
  return intensity === "soft"
    ? "0 2px 6px rgba(20, 25, 20, 0.025), 0 8px 24px rgba(20, 25, 20, 0.04)"
    : intensity === "elevated"
      ? "0 3px 10px rgba(20, 25, 20, 0.045), 0 16px 40px rgba(20, 25, 20, 0.075)"
      : "0 2px 8px rgba(20, 25, 20, 0.035), 0 12px 32px rgba(20, 25, 20, 0.055)";
}

export type MusicModeType = "none" | "library" | "quran" | "upload";
export type QuranVerseId =
  | "ar-rum-21"
  | "an-nisa-1"
  | "al-furqan-74"
  | "an-nahl-72"
  | "al-baqarah-187";
export type SectionTransitionType =
  | "fade-up"
  | "curtain-slide"
  | "cinematic-zoom"
  | "editorial-reveal";

export type StudioSectionKey =
  | "hero"
  | "greeting"
  | "couple"
  | "loveStory"
  | "countdown"
  | "events"
  | "gallery"
  | "rsvp"
  | "guestbook"
  | "gift"
  | "liveStream"
  | "closing";

export type DecorationLevel = "minimal" | "balanced" | "ornate";

export interface TemplateCategoryMeta {
  id: TemplateCategoryId;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
  badgeColor: string;
  collection?: "core" | "expansion" | "adventure" | "immersive3d" | "signature";
  designStyle?: DesignStyleId;
}

export type MansionRoomId =
  | "grand-entrance"
  | "grand-lobby"
  | "couple-gallery"
  | "love-story"
  | "wedding-hall"
  | "garden-area"
  | "rsvp-desk"
  | "gift-corner";

export type World3DThemeId =
  | "royal-wedding-mansion"
  | "enchanted-garden"
  | "javanese-joglo"
  | "mountain-wedding"
  | "ocean-palace";

export type GraphicsQualityPreset = "auto" | "low" | "medium" | "high";
export type MansionDecorPreset = "classic-ivory" | "champagne-royale" | "blush-velvet";

export interface Experience3DStudioConfig {
  enabled: boolean;
  worldId: World3DThemeId;
  defaultQuality: GraphicsQualityPreset;
  openingHeadline: string;
  decorPreset: MansionDecorPreset;
  giftShippingAddress: string;
  enabledRooms: MansionRoomId[];
  roomOrder: MansionRoomId[];
  startRoom: MansionRoomId;
  walkSpeedMultiplier: number;
  lookSensitivity: number;
  showControlHints: boolean;
  enableAmbientAnimations: boolean;
}

export const ALL_MANSION_ROOMS: MansionRoomId[] = [
  "grand-entrance",
  "grand-lobby",
  "couple-gallery",
  "love-story",
  "wedding-hall",
  "garden-area",
  "rsvp-desk",
  "gift-corner",
];

export const DEFAULT_EXPERIENCE_3D_CONFIG: Experience3DStudioConfig = {
  enabled: true,
  worldId: "royal-wedding-mansion",
  defaultQuality: "auto",
  openingHeadline: "Welcome to Our Royal Wedding Mansion",
  decorPreset: "champagne-royale",
  giftShippingAddress: "",
  enabledRooms: [...ALL_MANSION_ROOMS],
  roomOrder: [...ALL_MANSION_ROOMS],
  startRoom: "grand-entrance",
  walkSpeedMultiplier: 1,
  lookSensitivity: 1,
  showControlHints: true,
  enableAmbientAnimations: true,
};

export interface DestinationMeta {
  region: string;
  elevationOrFeature: string;
  coordinates: string;
  venueSuggestion: string;
  narrativeQuote: string;
  photoCredit?: string;
}

export interface TemplateDefinition {
  code: string;
  name: string;
  categoryId: TemplateCategoryId;
  categoryLabel: string;
  description: string;
  tagline: string;
  isPremium: boolean;
  isDark: boolean;
  isNew?: boolean;
  collection?: "core" | "expansion" | "adventure" | "immersive3d" | "signature";
  designStyle?: DesignStyleId;
  experienceMode?: "2d-scroll" | "3d-world";
  /**
   * Which renderer draws a 2D invitation. "classic" (default) is the shared section pipeline;
   * "editorial-folio" is the bespoke magazine-spread experience in components/invitations/editorial.
   */
  renderEngine?: "classic" | "editorial-folio" | "pampas-blush" | "wayang-kelir" | "majalah-sah" | "elegan-grey";
  worldId?: World3DThemeId;
  motionPreset?: MotionPresetId;
  sectionTransition?: SectionTransitionType;
  heroPhotoUrl?: string;
  destinationMeta?: DestinationMeta;
  palette: {
    background: string;
    surface: string;
    primary: string;
    secondary: string;
    text: string;
    mutedText: string;
    buttonBg: string;
    buttonText: string;
    border: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    scriptFont?: string;
  };
  openingType: OpeningAnimationType;
  interactiveMode: InteractiveExperienceType;
  heroVariant: HeroLayoutVariant;
  coupleVariant: CoupleLayoutVariant;
  galleryVariant: GalleryLayoutVariant;
  navVariant: NavStyleVariant;
  ornamentPack: OrnamentPackId;
  ambientEffect:
    | "none"
    | "petals"
    | "stars"
    | "gold-dust"
    | "aurora"
    | "fireflies"
    | "waves"
    | "mist"
    | "clouds";
  defaultMusicTrackId: string;
  tags: string[];
  seoKeywords: string[];
}

export type MotionIntensityId = "soft" | "balanced" | "dramatic";
export type BackdropSlotKey = "hero" | "middle" | "closing";
export type BackdropFocusId = "top" | "center" | "bottom";

/** Photo the couple picked for a section backdrop. */
export interface StudioBackdropPhoto {
  url: string;
  /** Veil opacity 0..0.85 (raised automatically when needed for text contrast). */
  dim?: number;
  focus?: BackdropFocusId;
}

/**
 * Only the workspace's own public media or the bundled demo photos may be used as backdrops,
 * so a backdrop can never point at a private file or an outside host.
 */
export const BACKDROP_URL_PATTERN =
  /^(?:\/api\/(?:public-media|demo-media)\/[A-Za-z0-9_-]+|\/demo\/[A-Za-z0-9/_.-]+\.(?:jpe?g|png|webp))$/;

function parseBackdropPhoto(raw: unknown): StudioBackdropPhoto | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.url !== "string" || !BACKDROP_URL_PATTERN.test(r.url) || r.url.includes("..")) return undefined;
  return {
    url: r.url,
    dim: typeof r.dim === "number" && Number.isFinite(r.dim) ? Math.min(0.85, Math.max(0, r.dim)) : undefined,
    focus: r.focus === "top" || r.focus === "bottom" || r.focus === "center" ? r.focus : undefined,
  };
}

export function parseStudioBackdrops(raw: unknown): Partial<Record<BackdropSlotKey, StudioBackdropPhoto>> {
  const out: Partial<Record<BackdropSlotKey, StudioBackdropPhoto>> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const slot of ["hero", "middle", "closing"] as const) {
    const photo = parseBackdropPhoto((raw as Record<string, unknown>)[slot]);
    if (photo) out[slot] = photo;
  }
  return out;
}

export interface StudioCustomization {
  secondaryColor?: string;
  textColor?: string;
  buttonColor?: string;
  overlayOpacity: number;
  openingStyle?: OpeningAnimationType;
  decorationStyle: DecorationLevel;
  shadowIntensity?: ShadowIntensity;
  sectionTransition?: SectionTransitionType;
  motionPreset?: MotionPresetId;
  scrollAnimation?: ScrollRevealType;
  textAnimation?: TextAnimationType;
  galleryAnimation?: GalleryAnimationType;
  enableParallax: boolean;
  reducedMotion: "system" | "always" | "off";
  guestGreetingPrefix: string;
  greetingTitle: string;
  greetingBody: string;
  liveStreamUrl: string;
  liveStreamTitle: string;
  liveStreamTime: string;
  musicVolume: number;
  musicMode: MusicModeType;
  quranVerseId?: QuranVerseId;
  musicAutoplayAfterOpen: boolean;
  musicStartSeconds: number;
  musicLoop: boolean;
  musicRightsConfirmed: boolean;
  heroAlignment: "center" | "left";
  enableInteractive: boolean;
  sectionOrder: StudioSectionKey[];
  experience3d?: Experience3DStudioConfig;
  /** Section backdrop photos picked in Studio; empty = automatic (cover → gallery → template photo). */
  backdrops: Partial<Record<BackdropSlotKey, StudioBackdropPhoto>>;
  /** Smooth wheel scrolling on desktop (off = native scrolling). */
  smoothScroll: boolean;
  /** Soft light following the mouse on desktop. */
  cursorGlow: boolean;
  motionIntensity: MotionIntensityId;
}

export const DEFAULT_SECTION_ORDER: StudioSectionKey[] = [
  "hero",
  "greeting",
  "couple",
  "loveStory",
  "countdown",
  "events",
  "gallery",
  "rsvp",
  "guestbook",
  "gift",
  "liveStream",
  "closing",
];

export const DEFAULT_STUDIO_CUSTOMIZATION: StudioCustomization = {
  backdrops: {},
  smoothScroll: true,
  cursorGlow: true,
  motionIntensity: "balanced",
  overlayOpacity: 0.45,
  decorationStyle: "balanced",
  shadowIntensity: "balanced",
  sectionTransition: "fade-up",
  enableParallax: true,
  reducedMotion: "system",
  guestGreetingPrefix: "Kepada Yth. Bapak/Ibu/Saudara/i",
  greetingTitle: "Assalamu'alaikum Wr. Wb. & Salam Sejahtera",
  greetingBody:
    "Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan acara pernikahan kami serta mengundang Bapak/Ibu/Saudara/i untuk berkenan hadir dan memberikan doa restu.",
  liveStreamUrl: "",
  liveStreamTitle: "Siaran Langsung Prosesi Pernikahan",
  liveStreamTime: "Mulai 08:00 WIB",
  musicVolume: 0.65,
  musicMode: "library",
  musicAutoplayAfterOpen: true,
  musicStartSeconds: 0,
  musicLoop: true,
  musicRightsConfirmed: false,
  heroAlignment: "center",
  enableInteractive: true,
  sectionOrder: [...DEFAULT_SECTION_ORDER],
  experience3d: { ...DEFAULT_EXPERIENCE_3D_CONFIG },
};

const VALID_MANSION_ROOMS = new Set<MansionRoomId>(ALL_MANSION_ROOMS);
const REQUIRED_CORE_MANSION_ROOMS: MansionRoomId[] = ["grand-entrance", "grand-lobby"];

function parseExperience3DConfig(raw: unknown): Experience3DStudioConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_EXPERIENCE_3D_CONFIG,
      enabledRooms: [...ALL_MANSION_ROOMS],
      roomOrder: [...ALL_MANSION_ROOMS],
    };
  }
  const r = raw as Partial<Experience3DStudioConfig>;
  const rawOrder = Array.isArray(r.roomOrder)
    ? r.roomOrder.filter((k): k is MansionRoomId => VALID_MANSION_ROOMS.has(k))
    : [];
  const dedupOrder: MansionRoomId[] = [];
  for (const k of rawOrder) {
    if (!dedupOrder.includes(k)) dedupOrder.push(k);
  }
  for (const k of ALL_MANSION_ROOMS) {
    if (!dedupOrder.includes(k)) dedupOrder.push(k);
  }

  const rawEnabled = Array.isArray(r.enabledRooms)
    ? r.enabledRooms.filter((k): k is MansionRoomId => VALID_MANSION_ROOMS.has(k))
    : [...ALL_MANSION_ROOMS];
  const enabledSet = new Set<MansionRoomId>(rawEnabled);
  for (const coreRoom of REQUIRED_CORE_MANSION_ROOMS) {
    enabledSet.add(coreRoom);
  }
  const enabledRooms = dedupOrder.filter((k) => enabledSet.has(k));

  const startRoom: MansionRoomId =
    r.startRoom && VALID_MANSION_ROOMS.has(r.startRoom) && enabledSet.has(r.startRoom)
      ? r.startRoom
      : "grand-entrance";

  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : DEFAULT_EXPERIENCE_3D_CONFIG.enabled,
    worldId: "royal-wedding-mansion",
    defaultQuality:
      r.defaultQuality === "low" ||
      r.defaultQuality === "medium" ||
      r.defaultQuality === "high" ||
      r.defaultQuality === "auto"
        ? r.defaultQuality
        : "auto",
    openingHeadline:
      typeof r.openingHeadline === "string" && r.openingHeadline.trim()
        ? r.openingHeadline.trim().slice(0, 160)
        : DEFAULT_EXPERIENCE_3D_CONFIG.openingHeadline,
    decorPreset:
      r.decorPreset === "classic-ivory" ||
      r.decorPreset === "champagne-royale" ||
      r.decorPreset === "blush-velvet"
        ? r.decorPreset
        : DEFAULT_EXPERIENCE_3D_CONFIG.decorPreset,
    giftShippingAddress:
      typeof r.giftShippingAddress === "string"
        ? r.giftShippingAddress.trim().slice(0, 300)
        : "",
    enabledRooms,
    roomOrder: dedupOrder,
    startRoom,
    walkSpeedMultiplier:
      typeof r.walkSpeedMultiplier === "number" && Number.isFinite(r.walkSpeedMultiplier)
        ? Math.min(1.6, Math.max(0.6, Number(r.walkSpeedMultiplier.toFixed(2))))
        : 1,
    lookSensitivity:
      typeof r.lookSensitivity === "number" && Number.isFinite(r.lookSensitivity)
        ? Math.min(1.8, Math.max(0.5, Number(r.lookSensitivity.toFixed(2))))
        : 1,
    showControlHints:
      typeof r.showControlHints === "boolean"
        ? r.showControlHints
        : DEFAULT_EXPERIENCE_3D_CONFIG.showControlHints,
    enableAmbientAnimations:
      typeof r.enableAmbientAnimations === "boolean"
        ? r.enableAmbientAnimations
        : DEFAULT_EXPERIENCE_3D_CONFIG.enableAmbientAnimations,
  };
}

const VALID_SECTION_KEYS = new Set<StudioSectionKey>(DEFAULT_SECTION_ORDER);
const VALID_QURAN_VERSES = new Set<QuranVerseId>([
  "ar-rum-21",
  "an-nisa-1",
  "al-furqan-74",
  "an-nahl-72",
  "al-baqarah-187",
]);
const VALID_TRANSITIONS = new Set<SectionTransitionType>([
  "fade-up",
  "curtain-slide",
  "cinematic-zoom",
  "editorial-reveal",
]);

const VALID_OPENINGS = new Set<OpeningAnimationType>([
  "envelope-opening",
  "curtain-reveal",
  "book-opening",
  "royal-gate",
  "cinematic-reveal",
  "floral-reveal",
  "glass-reveal",
  "pixel-world",
  "3d-door",
  "paper-unfold",
  "sunrise-reveal",
  "mountain-gate",
  "adventure-journal",
  "cinematic-fade",
  "floating-photo-reveal",
  "layered-paper-opening",
  "starfield-reveal",
  "watercolor-reveal",
  "vintage-postcard-opening",
  "luxury-frame-reveal",
]);

const VALID_MOTION_PRESETS = new Set<MotionPresetId>([
  "elegant",
  "luxury",
  "romantic",
  "cinematic",
  "minimal",
  "floral",
  "islamic",
  "nature",
  "adventure",
  "modern",
]);

const VALID_SCROLL_ANIMATIONS = new Set<ScrollRevealType>([
  "fade",
  "slide-up",
  "slide-side",
  "stagger",
  "image-mask",
  "text-line",
  "parallax",
  "scale",
  "blur-focus",
  "timeline",
]);

const VALID_TEXT_ANIMATIONS = new Set<TextAnimationType>([
  "letter-reveal",
  "line-reveal",
  "word-stagger",
  "elegant-fade",
  "tracking-expand",
]);

const VALID_GALLERY_ANIMATIONS = new Set<GalleryAnimationType>([
  "masonry-stagger",
  "mask-zoom",
  "polaroid-fan",
  "film-glide",
  "clean-fade",
]);

export function parseStudioCustomization(rawJson?: string | null): StudioCustomization {
  if (!rawJson) {
    return { ...DEFAULT_STUDIO_CUSTOMIZATION, sectionOrder: [...DEFAULT_SECTION_ORDER] };
  }
  try {
    const parsed = JSON.parse(rawJson) as Partial<StudioCustomization>;
    const normalizedOrder = Array.isArray(parsed.sectionOrder)
      ? parsed.sectionOrder.filter((k): k is StudioSectionKey => VALID_SECTION_KEYS.has(k))
      : [];
    // Ensure all keys remain present if custom array was partial
    const fullOrder = [...normalizedOrder];
    for (const k of DEFAULT_SECTION_ORDER) {
      if (!fullOrder.includes(k)) fullOrder.push(k);
    }

    return {
      secondaryColor:
        typeof parsed.secondaryColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(parsed.secondaryColor)
          ? parsed.secondaryColor
          : undefined,
      textColor:
        typeof parsed.textColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(parsed.textColor)
          ? parsed.textColor
          : undefined,
      buttonColor:
        typeof parsed.buttonColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(parsed.buttonColor)
          ? parsed.buttonColor
          : undefined,
      overlayOpacity:
        typeof parsed.overlayOpacity === "number" && Number.isFinite(parsed.overlayOpacity)
          ? Math.min(0.85, Math.max(0, parsed.overlayOpacity))
          : DEFAULT_STUDIO_CUSTOMIZATION.overlayOpacity,
      openingStyle:
        parsed.openingStyle && VALID_OPENINGS.has(parsed.openingStyle)
          ? parsed.openingStyle
          : undefined,
      decorationStyle:
        parsed.decorationStyle === "minimal" ||
        parsed.decorationStyle === "balanced" ||
        parsed.decorationStyle === "ornate"
          ? parsed.decorationStyle
          : "balanced",
      shadowIntensity:
        parsed.shadowIntensity === "soft" ||
        parsed.shadowIntensity === "balanced" ||
        parsed.shadowIntensity === "elevated"
          ? parsed.shadowIntensity
          : DEFAULT_STUDIO_CUSTOMIZATION.shadowIntensity,
      guestGreetingPrefix:
        typeof parsed.guestGreetingPrefix === "string" && parsed.guestGreetingPrefix.trim()
          ? parsed.guestGreetingPrefix.trim().slice(0, 80)
          : DEFAULT_STUDIO_CUSTOMIZATION.guestGreetingPrefix,
      greetingTitle:
        typeof parsed.greetingTitle === "string" && parsed.greetingTitle.trim()
          ? parsed.greetingTitle.trim().slice(0, 140)
          : DEFAULT_STUDIO_CUSTOMIZATION.greetingTitle,
      greetingBody:
        typeof parsed.greetingBody === "string" && parsed.greetingBody.trim()
          ? parsed.greetingBody.trim().slice(0, 600)
          : DEFAULT_STUDIO_CUSTOMIZATION.greetingBody,
      liveStreamUrl:
        typeof parsed.liveStreamUrl === "string" ? parsed.liveStreamUrl.trim().slice(0, 400) : "",
      liveStreamTitle:
        typeof parsed.liveStreamTitle === "string" && parsed.liveStreamTitle.trim()
          ? parsed.liveStreamTitle.trim().slice(0, 120)
          : DEFAULT_STUDIO_CUSTOMIZATION.liveStreamTitle,
      liveStreamTime:
        typeof parsed.liveStreamTime === "string" && parsed.liveStreamTime.trim()
          ? parsed.liveStreamTime.trim().slice(0, 80)
          : DEFAULT_STUDIO_CUSTOMIZATION.liveStreamTime,
      musicVolume:
        typeof parsed.musicVolume === "number" && Number.isFinite(parsed.musicVolume)
          ? Math.min(1, Math.max(0, parsed.musicVolume))
          : DEFAULT_STUDIO_CUSTOMIZATION.musicVolume,
      musicMode:
        parsed.musicMode === "none" ||
        parsed.musicMode === "library" ||
        parsed.musicMode === "quran" ||
        parsed.musicMode === "upload"
          ? parsed.musicMode
          : DEFAULT_STUDIO_CUSTOMIZATION.musicMode,
      quranVerseId:
        parsed.quranVerseId && VALID_QURAN_VERSES.has(parsed.quranVerseId)
          ? parsed.quranVerseId
          : undefined,
      musicAutoplayAfterOpen:
        typeof parsed.musicAutoplayAfterOpen === "boolean"
          ? parsed.musicAutoplayAfterOpen
          : DEFAULT_STUDIO_CUSTOMIZATION.musicAutoplayAfterOpen,
      musicStartSeconds:
        typeof parsed.musicStartSeconds === "number" && Number.isFinite(parsed.musicStartSeconds)
          ? Math.min(600, Math.max(0, Math.round(parsed.musicStartSeconds)))
          : 0,
      musicLoop:
        typeof parsed.musicLoop === "boolean"
          ? parsed.musicLoop
          : parsed.musicMode === "quran"
            ? false
            : true,
      musicRightsConfirmed: Boolean(parsed.musicRightsConfirmed),
      sectionTransition:
        parsed.sectionTransition && VALID_TRANSITIONS.has(parsed.sectionTransition)
          ? parsed.sectionTransition
          : DEFAULT_STUDIO_CUSTOMIZATION.sectionTransition,
      motionPreset:
        parsed.motionPreset && VALID_MOTION_PRESETS.has(parsed.motionPreset)
          ? parsed.motionPreset
          : undefined,
      scrollAnimation:
        parsed.scrollAnimation && VALID_SCROLL_ANIMATIONS.has(parsed.scrollAnimation)
          ? parsed.scrollAnimation
          : undefined,
      textAnimation:
        parsed.textAnimation && VALID_TEXT_ANIMATIONS.has(parsed.textAnimation)
          ? parsed.textAnimation
          : undefined,
      galleryAnimation:
        parsed.galleryAnimation && VALID_GALLERY_ANIMATIONS.has(parsed.galleryAnimation)
          ? parsed.galleryAnimation
          : undefined,
      enableParallax:
        typeof parsed.enableParallax === "boolean"
          ? parsed.enableParallax
          : DEFAULT_STUDIO_CUSTOMIZATION.enableParallax,
      reducedMotion:
        parsed.reducedMotion === "always" ||
        parsed.reducedMotion === "off" ||
        parsed.reducedMotion === "system"
          ? parsed.reducedMotion
          : DEFAULT_STUDIO_CUSTOMIZATION.reducedMotion,
      heroAlignment: parsed.heroAlignment === "left" ? "left" : "center",
      enableInteractive:
        typeof parsed.enableInteractive === "boolean" ? parsed.enableInteractive : true,
      sectionOrder: fullOrder,
      experience3d: parseExperience3DConfig((parsed as { experience3d?: unknown }).experience3d),
      backdrops: parseStudioBackdrops((parsed as { backdrops?: unknown }).backdrops),
      smoothScroll: typeof parsed.smoothScroll === "boolean" ? parsed.smoothScroll : true,
      cursorGlow: typeof parsed.cursorGlow === "boolean" ? parsed.cursorGlow : true,
      motionIntensity:
        parsed.motionIntensity === "soft" || parsed.motionIntensity === "dramatic" ? parsed.motionIntensity : "balanced",
    };
  } catch {
    return {
      ...DEFAULT_STUDIO_CUSTOMIZATION,
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      experience3d: parseExperience3DConfig(undefined),
    };
  }
}

export interface InvitationRenderData {
  slug: string;
  templateCode?: string | null;
  headline: string | null;
  partner1FullName: string;
  partner1Parents: string | null;
  partner1PhotoUrl: string | null;
  partner2FullName: string;
  partner2Parents: string | null;
  partner2PhotoUrl: string | null;
  coverImageUrl: string | null;
  akadTitle: string;
  akadDate: string | null;
  akadTime: string | null;
  akadVenue: string | null;
  akadAddress: string | null;
  receptionTitle: string;
  receptionDate: string | null;
  receptionTime: string | null;
  receptionVenue: string | null;
  receptionAddress: string | null;
  googleMapsUrl: string | null;
  loveStory: string | null;
  musicUrl: string | null;
  musicTitle?: string | null;
  bankName: string | null;
  bankAccountNo: string | null;
  bankAccountName: string | null;
  qrisImageUrl: string | null;
  story1PhotoUrl?: string | null;
  story2PhotoUrl?: string | null;
  closingMessage: string | null;
  media: Array<{
    id: string;
    url: string;
    caption: string | null;
  }>;
  settings: {
    primaryColor: string;
    backgroundColor: string;
    fontHeading?: string;
    fontBody?: string;
    showCountdown: boolean;
    showGallery: boolean;
    showLoveStory: boolean;
    showDigitalGift: boolean;
    showRsvp: boolean;
    showGuestbook: boolean;
    enableMusic: boolean;
  };
  wishes: Array<{
    id: string;
    guestName: string;
    status: string;
    message: string | null;
    submittedAt: string;
  }>;
}

export interface PersonalizedGuestInfo {
  name: string;
  token: string;
  qrDataUrl?: string;
  qrPayload?: string;
}

// ==========================================
// WCAG Contrast & Color Accessibility Helpers
// ==========================================

export function normalizeHex(hex: string): string | null {
  const cleaned = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return (
      "#" +
      cleaned
        .split("")
        .map((c) => c + c)
        .join("")
        .toUpperCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
    return `#${cleaned.slice(0, 6).toUpperCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  const num = parseInt(normalized.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(92, 124, 103, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.5;
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function isColorDark(hex: string): boolean {
  return getRelativeLuminance(hex) < 0.35;
}

export function suggestReadableTextColor(bgHex: string): string {
  return isColorDark(bgHex) ? "#FAF7F2" : "#1F2421";
}

export function resolveFontFamilyCss(fontName?: string | null, fallbackType: "heading" | "body" = "heading"): string {
  const name = (fontName || "").trim().toLowerCase();
  if (name.includes("bodoni")) return "var(--font-bodoni), Georgia, serif";
  if (name.includes("manrope")) return "var(--font-manrope), system-ui, sans-serif";
  if (name.includes("montserrat")) return "var(--font-montserrat), system-ui, sans-serif";
  if (name.includes("lato")) return "var(--font-lato), system-ui, sans-serif";
  if (name.includes("allura")) return "var(--font-allura), Georgia, cursive";
  if (name.includes("cormorant")) return "var(--font-serif), Georgia, serif";
  if (name.includes("playfair")) return "var(--font-playfair), Georgia, serif";
  if (name.includes("cinzel")) return "var(--font-cinzel), Georgia, serif";
  if (name.includes("great vibes") || name.includes("script")) return "var(--font-script), Georgia, cursive";
  if (name.includes("space grotesk") || name.includes("grotesk")) return "var(--font-grotesk), system-ui, sans-serif";
  if (name.includes("lora")) return "var(--font-lora), Georgia, serif";
  if (name.includes("dm sans")) return "var(--font-dmsans), system-ui, sans-serif";
  if (name.includes("archivo")) return "var(--font-archivo-narrow), Arial Narrow, sans-serif";
  if (name.includes("forum")) return "var(--font-forum), Georgia, serif";
  if (name.includes("alegreya")) return "var(--font-alegreya), Georgia, serif";
  if (name.includes("jakarta")) return "var(--font-sans), system-ui, sans-serif";
  return fallbackType === "heading"
    ? "var(--font-serif), Georgia, serif"
    : "var(--font-sans), system-ui, sans-serif";
}

export function isSafeExternalHttpUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
