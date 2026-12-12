import type {
  GalleryAnimationType,
  MotionPresetId,
  ScrollRevealType,
  SectionTransitionType,
  StoryLayoutStyle,
  StudioCustomization,
  StudioSectionKey,
  TemplateCategoryId,
  TemplateDefinition,
  TextAnimationType,
} from "./types";

export type CardTreatment =
  | "editorial-open"
  | "floating-soft"
  | "glass-luxe"
  | "framed-classic";

export interface MotionProfileConfig {
  presetId: MotionPresetId;
  label: string;
  description: string;
  duration: number;
  ease: [number, number, number, number];
  heroTextAnimation: TextAnimationType;
  heroZoomScale: number;
  sectionRevealMap: Record<StudioSectionKey, ScrollRevealType>;
  galleryAnimation: GalleryAnimationType;
  storyStyle: StoryLayoutStyle;
  cardTreatment: CardTreatment;
  enableFilmGrain?: boolean;
  parallaxStrength: number;
  reduced: boolean;
}

const DEFAULT_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CINEMA_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const GENTLE_EASE: [number, number, number, number] = [0.25, 0.85, 0.35, 1];

export const MOTION_PRESETS: Record<
  MotionPresetId,
  Omit<MotionProfileConfig, "reduced">
> = {
  elegant: {
    presetId: "elegant",
    label: "Elegant Heritage",
    description: "Pintu & ornamen klasik terbuka khidmat dengan transisi lembut",
    duration: 0.72,
    ease: DEFAULT_EASE,
    heroTextAnimation: "line-reveal",
    heroZoomScale: 1.04,
    sectionRevealMap: {
      hero: "fade",
      greeting: "blur-focus",
      couple: "stagger",
      loveStory: "timeline",
      countdown: "scale",
      events: "slide-up",
      gallery: "stagger",
      rsvp: "slide-up",
      guestbook: "fade",
      gift: "scale",
      liveStream: "fade",
      closing: "blur-focus",
    },
    galleryAnimation: "masonry-stagger",
    storyStyle: "editorial",
    cardTreatment: "framed-classic",
    parallaxStrength: 14,
  },
  luxury: {
    presetId: "luxury",
    label: "Luxury Royal",
    description: "Masuk perlahan bak gala malam mewah dengan bingkai emas & aksen kilau",
    duration: 0.82,
    ease: CINEMA_EASE,
    heroTextAnimation: "tracking-expand",
    heroZoomScale: 1.07,
    sectionRevealMap: {
      hero: "scale",
      greeting: "blur-focus",
      couple: "image-mask",
      loveStory: "timeline",
      countdown: "scale",
      events: "stagger",
      gallery: "image-mask",
      rsvp: "slide-up",
      guestbook: "fade",
      gift: "scale",
      liveStream: "blur-focus",
      closing: "scale",
    },
    galleryAnimation: "mask-zoom",
    storyStyle: "cinematic",
    cardTreatment: "framed-classic",
    parallaxStrength: 20,
  },
  romantic: {
    presetId: "romantic",
    label: "Romantic Pastel",
    description: "Sapuan puitis halus, elemen mengapung lembut & galeri polaroid hangat",
    duration: 0.76,
    ease: GENTLE_EASE,
    heroTextAnimation: "word-stagger",
    heroZoomScale: 1.05,
    sectionRevealMap: {
      hero: "fade",
      greeting: "text-line",
      couple: "image-mask",
      loveStory: "timeline",
      countdown: "fade",
      events: "slide-up",
      gallery: "stagger",
      rsvp: "slide-up",
      guestbook: "stagger",
      gift: "fade",
      liveStream: "fade",
      closing: "blur-focus",
    },
    galleryAnimation: "polaroid-fan",
    storyStyle: "polaroid",
    cardTreatment: "floating-soft",
    parallaxStrength: 14,
  },
  cinematic: {
    presetId: "cinematic",
    label: "Cinematic 35mm",
    description: "Gerakan film layar lebar widescreen, film grain halus & masking foto",
    duration: 0.88,
    ease: CINEMA_EASE,
    heroTextAnimation: "letter-reveal",
    heroZoomScale: 1.08,
    sectionRevealMap: {
      hero: "blur-focus",
      greeting: "text-line",
      couple: "image-mask",
      loveStory: "timeline",
      countdown: "fade",
      events: "slide-side",
      gallery: "image-mask",
      rsvp: "slide-up",
      guestbook: "fade",
      gift: "scale",
      liveStream: "blur-focus",
      closing: "blur-focus",
    },
    galleryAnimation: "film-glide",
    storyStyle: "cinematic",
    cardTreatment: "editorial-open",
    enableFilmGrain: true,
    parallaxStrength: 24,
  },
  minimal: {
    presetId: "minimal",
    label: "Minimalist Editorial",
    description: "Tipografi bersih tanpa beban, transisi presisi dan ruang bernapas luas",
    duration: 0.58,
    ease: DEFAULT_EASE,
    heroTextAnimation: "line-reveal",
    heroZoomScale: 1.02,
    sectionRevealMap: {
      hero: "fade",
      greeting: "text-line",
      couple: "fade",
      loveStory: "slide-up",
      countdown: "fade",
      events: "slide-up",
      gallery: "fade",
      rsvp: "fade",
      guestbook: "fade",
      gift: "fade",
      liveStream: "fade",
      closing: "fade",
    },
    galleryAnimation: "clean-fade",
    storyStyle: "editorial",
    cardTreatment: "editorial-open",
    parallaxStrength: 8,
  },
  floral: {
    presetId: "floral",
    label: "Floral & Botanical",
    description: "Kelopak melayang alami, foto mengembang halus dan nuansa taman lembut",
    duration: 0.74,
    ease: GENTLE_EASE,
    heroTextAnimation: "word-stagger",
    heroZoomScale: 1.05,
    sectionRevealMap: {
      hero: "fade",
      greeting: "blur-focus",
      couple: "image-mask",
      loveStory: "timeline",
      countdown: "scale",
      events: "slide-up",
      gallery: "stagger",
      rsvp: "slide-up",
      guestbook: "stagger",
      gift: "scale",
      liveStream: "fade",
      closing: "blur-focus",
    },
    galleryAnimation: "masonry-stagger",
    storyStyle: "polaroid",
    cardTreatment: "floating-soft",
    parallaxStrength: 14,
  },
  islamic: {
    presetId: "islamic",
    label: "Islamic Spiritual",
    description: "Gerakan tenang teduh, simetri lengkung geometri dan cahaya khidmat",
    duration: 0.78,
    ease: DEFAULT_EASE,
    heroTextAnimation: "elegant-fade",
    heroZoomScale: 1.03,
    sectionRevealMap: {
      hero: "fade",
      greeting: "blur-focus",
      couple: "scale",
      loveStory: "timeline",
      countdown: "scale",
      events: "slide-up",
      gallery: "stagger",
      rsvp: "slide-up",
      guestbook: "fade",
      gift: "scale",
      liveStream: "fade",
      closing: "blur-focus",
    },
    galleryAnimation: "mask-zoom",
    storyStyle: "editorial",
    cardTreatment: "framed-classic",
    parallaxStrength: 10,
  },
  nature: {
    presetId: "nature",
    label: "Rustic & Coastal Nature",
    description: "Aliran organik angin pantai & alam bebas dengan kartu lembut natural",
    duration: 0.76,
    ease: DEFAULT_EASE,
    heroTextAnimation: "word-stagger",
    heroZoomScale: 1.06,
    sectionRevealMap: {
      hero: "fade",
      greeting: "text-line",
      couple: "image-mask",
      loveStory: "timeline",
      countdown: "slide-up",
      events: "slide-up",
      gallery: "masonry-stagger" as unknown as ScrollRevealType,
      rsvp: "slide-up",
      guestbook: "fade",
      gift: "scale",
      liveStream: "fade",
      closing: "blur-focus",
    },
    galleryAnimation: "polaroid-fan",
    storyStyle: "journal",
    cardTreatment: "editorial-open",
    parallaxStrength: 18,
  },
  adventure: {
    presetId: "adventure",
    label: "Adventure & Nature",
    description: "Parallax pegunungan, jurnal ekspedisi & transisi fajar sinematik",
    duration: 0.84,
    ease: CINEMA_EASE,
    heroTextAnimation: "tracking-expand",
    heroZoomScale: 1.08,
    sectionRevealMap: {
      hero: "parallax",
      greeting: "blur-focus",
      couple: "image-mask",
      loveStory: "timeline",
      countdown: "scale",
      events: "slide-side",
      gallery: "image-mask",
      rsvp: "slide-up",
      guestbook: "stagger",
      gift: "scale",
      liveStream: "fade",
      closing: "blur-focus",
    },
    galleryAnimation: "mask-zoom",
    storyStyle: "journal",
    cardTreatment: "editorial-open",
    parallaxStrength: 24,
  },
  modern: {
    presetId: "modern",
    label: "Modern Futuristic",
    description: "Kaca transparan berlapis, cahaya aurora & transisi kaca cair cepat",
    duration: 0.64,
    ease: DEFAULT_EASE,
    heroTextAnimation: "letter-reveal",
    heroZoomScale: 1.05,
    sectionRevealMap: {
      hero: "blur-focus",
      greeting: "blur-focus",
      couple: "scale",
      loveStory: "timeline",
      countdown: "scale",
      events: "slide-side",
      gallery: "image-mask",
      rsvp: "slide-up",
      guestbook: "stagger",
      gift: "scale",
      liveStream: "blur-focus",
      closing: "blur-focus",
    },
    galleryAnimation: "mask-zoom",
    storyStyle: "cinematic",
    cardTreatment: "glass-luxe",
    parallaxStrength: 20,
  },
};

// Ensure clean ScrollRevealType on `nature.sectionRevealMap.gallery`
MOTION_PRESETS.nature.sectionRevealMap.gallery = "stagger";

export const CATEGORY_DEFAULT_MOTION_PRESET: Record<
  TemplateCategoryId,
  MotionPresetId
> = {
  "luxury-elegant": "luxury",
  "ultra-luxury-royal": "luxury",
  "minimalist-editorial": "minimal",
  "modern-editorial-fashion": "minimal",
  "floral-botanical": "floral",
  "luxury-floral-garden": "floral",
  "romantic-pastel": "romantic",
  "artistic-creative-experience": "romantic",
  "traditional-indonesia": "elegant",
  "indonesian-heritage-premium": "elegant",
  "islamic-wedding": "islamic",
  "islamic-luxury-spiritual": "islamic",
  "rustic-earth": "nature",
  "nature-destination": "nature",
  "destination-nature-luxury": "nature",
  "modern-futuristic": "modern",
  "futuristic-digital-luxury": "modern",
  "premium-interactive-immersive": "modern",
  "cinematic-artistic": "cinematic",
  "romantic-cinematic": "cinematic",
  "adventure-nature": "adventure",
  "immersive-3d-world": "luxury",
  "signature-editorial": "minimal",
};

function mapTransitionToScrollFallback(
  transition?: SectionTransitionType
): ScrollRevealType | undefined {
  if (transition === "cinematic-zoom") return "scale";
  if (transition === "curtain-slide") return "slide-side";
  if (transition === "editorial-reveal") return "blur-focus";
  return undefined;
}

export function resolveEffectiveMotionProfile(
  template: TemplateDefinition,
  studioConfig: StudioCustomization,
  osReducedMotion = false
): MotionProfileConfig {
  const presetKey: MotionPresetId =
    studioConfig.motionPreset ??
    template.motionPreset ??
    CATEGORY_DEFAULT_MOTION_PRESET[template.categoryId] ??
    "elegant";

  const base = MOTION_PRESETS[presetKey] ?? MOTION_PRESETS.elegant;

  const isReduced =
    studioConfig.reducedMotion === "always" ||
    (studioConfig.reducedMotion !== "off" && osReducedMotion);

  const transitionOverride = mapTransitionToScrollFallback(
    studioConfig.sectionTransition ?? template.sectionTransition
  );

  const sectionRevealMap: Record<StudioSectionKey, ScrollRevealType> = {
    ...base.sectionRevealMap,
  };

  if (studioConfig.scrollAnimation) {
    for (const k of Object.keys(sectionRevealMap) as StudioSectionKey[]) {
      if (k !== "hero" && k !== "loveStory") {
        sectionRevealMap[k] = studioConfig.scrollAnimation;
      }
    }
  } else if (transitionOverride && !studioConfig.motionPreset) {
    sectionRevealMap.greeting = transitionOverride;
    sectionRevealMap.events = transitionOverride;
  }

  return {
    ...base,
    heroTextAnimation: studioConfig.textAnimation ?? base.heroTextAnimation,
    galleryAnimation: studioConfig.galleryAnimation ?? base.galleryAnimation,
    sectionRevealMap,
    parallaxStrength:
      isReduced || studioConfig.enableParallax === false
        ? 0
        : base.parallaxStrength,
    reduced: isReduced,
  };
}
