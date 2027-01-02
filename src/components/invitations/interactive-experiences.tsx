"use client";

import { useState } from "react";
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flower2,
  Gift,
  Heart,
  Image as ImageIcon,
  Layers,
  MapPin,
  MoonStar,
  ShieldCheck,
  Sparkles,
  Stamp,
  UserCheck,
  X,
} from "lucide-react";
import type {
  InteractiveExperienceType,
  InvitationRenderData,
  StudioCustomization,
  TemplateDefinition,
} from "@/lib/invitations/types";
import { buildDemoPlaceholderSvg } from "@/lib/invitations/template-demo-types";
import { hexWithAlpha, resolveFontFamilyCss } from "@/lib/invitations/types";

interface InteractiveExperienceProps {
  mode: InteractiveExperienceType;
  template: TemplateDefinition;
  data: InvitationRenderData;
  studioConfig: StudioCustomization;
  onNavigateSection: (sectionId: string) => void;
}

export function InteractiveExperienceModule({
  mode,
  template,
  data,
  studioConfig,
  onNavigateSection,
}: InteractiveExperienceProps) {
  if (mode === "none" || !studioConfig.enableInteractive) return null;

  const primary = studioConfig.buttonColor || template.palette.primary;
  const surface = template.palette.surface;
  const text = studioConfig.textColor || template.palette.text;
  const headingFont = resolveFontFamilyCss(template.typography.headingFont, "heading");

  const commonProps = {
    template,
    data,
    studioConfig,
    primary,
    surface,
    text,
    headingFont,
    onNavigateSection,
  };

  switch (mode) {
    case "interactive-village":
      return <InteractiveVillage {...commonProps} />;
    case "heritage-gate-3d":
      return <HeritageGate3D {...commonProps} />;
    case "glass-garden":
      return <GlassGardenInteractive {...commonProps} />;
    case "cinematic-reel":
      return <CinematicReelExperience {...commonProps} />;
    case "love-storybook":
      return <LoveStorybookExperience {...commonProps} />;
    case "celestial-orbit":
      return <CelestialConstellationExperience {...commonProps} />;
    case "islamic-arch":
      return <IslamicArchExperience {...commonProps} />;
    case "royal-seal":
      return <RoyalSealExperience {...commonProps} />;
    case "editorial-lookbook":
      return <EditorialLookbookExperience {...commonProps} />;
    case "destination-guide":
      return <DestinationGuideExperience {...commonProps} />;
    case "letter-fold":
      return <LetterFoldExperience {...commonProps} />;
    case "story-cards":
      return <StoryCardsExperience {...commonProps} />;
    case "love-museum":
      return <LoveMuseumExperience {...commonProps} />;
    case "vintage-postcard":
      return <VintagePostcardExperience {...commonProps} />;
    case "paper-theatre":
      return <PaperTheatreExperience {...commonProps} />;
    case "enchanted-forest":
      return <EnchantedForestExperience {...commonProps} />;
    case "floating-island":
      return <FloatingIslandExperience {...commonProps} />;
    case "forever-universe":
      return <ForeverUniverseExperience {...commonProps} />;
    case "mountain-journey":
      return <MountainJourneyExperience {...commonProps} />;
    case "summit-reveal":
      return <SummitRevealExperience {...commonProps} />;
    case "camp-under-stars":
      return <CampUnderStarsExperience {...commonProps} />;
    case "adventure-journal":
      return <AdventureJournalExperience {...commonProps} />;
    case "sunrise-experience":
      return <SunriseExperience {...commonProps} />;
    case "nature-parallax":
      return <NatureParallaxExperience {...commonProps} />;
    default:
      return null;
  }
}

interface SubProps {
  template: TemplateDefinition;
  data: InvitationRenderData;
  studioConfig: StudioCustomization;
  primary: string;
  surface: string;
  text: string;
  headingFont: string;
  onNavigateSection: (id: string) => void;
}

// 1. INTERACTIVE VILLAGE (Desa Pernikahan Interaktif)
function InteractiveVillage({
  template,
  data,
  primary,
  surface,
  text,
  headingFont,
  onNavigateSection,
}: SubProps) {
  const [avatar, setAvatar] = useState<"family" | "bride-friend" | "groom-friend">("family");
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [activeSpot, setActiveSpot] = useState<string | null>(null);

  const spots = [
    {
      id: "chapel",
      label: "Pendopo Acara",
      subtitle: "Akad & Resepsi",
      icon: Calendar,
      target: "events",
      title: data.akadTitle || "Akad & Resepsi",
      detail: `${data.akadVenue || "Venue Pernikahan"} • ${data.akadTime || "08:00 WIB"}`,
    },
    {
      id: "cottage",
      label: "Rumah Kisah",
      subtitle: "Cerita Cinta",
      icon: Heart,
      target: "loveStory",
      title: "Perjalanan Cinta Kami",
      detail:
        (data.loveStory || "").split(/\n\s*\n/)[0] ||
        `Kisah indah ${data.partner1FullName} & ${data.partner2FullName}.`,
    },
    {
      id: "pavilion",
      label: "Paviliun Foto",
      subtitle: `${data.media.length || 3} Momen`,
      icon: ImageIcon,
      target: "gallery",
      title: "Galeri Momen Bahagia",
      detail: "Telusuri rangkaian foto prewedding dan momen persiapan penuh kehangatan.",
    },
    {
      id: "gazebo",
      label: "Gazebo Doa & Kado",
      subtitle: "RSVP & Gift",
      icon: Gift,
      target: "rsvp",
      title: "Doa Restu & Amplop Digital",
      detail: "Kirimkan konfirmasi kehadiran serta ucapan doa terbaik untuk kedua mempelai.",
    },
  ];

  const activeSpotObj = spots.find((s) => s.id === activeSpot);

  const visitSpot = (id: string) => {
    setActiveSpot(id);
    setVisited((prev) => new Set([...prev, id]));
  };

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="relative overflow-hidden rounded-3xl p-5 sm:p-8 shadow-xl"
        style={{
          background: template.isDark
            ? `linear-gradient(160deg, ${surface}, ${hexWithAlpha(primary, 0.16)})`
            : `linear-gradient(160deg, ${surface}, ${hexWithAlpha(primary, 0.12)})`,
          border: `1px solid ${hexWithAlpha(primary, 0.3)}`,
          color: text,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider"
              style={{ backgroundColor: hexWithAlpha(primary, 0.16), color: primary }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              EverAfter Interactive Village
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
              Jelajahi Desa Pernikahan Kami
            </h2>
          </div>

          <div
            className="rounded-2xl px-3.5 py-2 text-xs font-medium"
            style={{ backgroundColor: hexWithAlpha(primary, 0.12), border: `1px solid ${hexWithAlpha(primary, 0.25)}` }}
          >
            Dijelajahi: <strong>{visited.size}/4</strong> Lokasi
          </div>
        </div>

        {/* Guest Character Selector */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="opacity-75">Pilih Peran Tamu:</span>
          {[
            { id: "family", label: "Keluarga Besar" },
            { id: "bride-friend", label: "Sahabat Mempelai Wanita" },
            { id: "groom-friend", label: "Sahabat Mempelai Pria" },
          ].map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => setAvatar(role.id as typeof avatar)}
              className="rounded-full px-3 py-1.5 font-medium transition-all cursor-pointer"
              style={{
                backgroundColor: avatar === role.id ? primary : hexWithAlpha(primary, 0.1),
                color: avatar === role.id ? template.palette.buttonText : text,
              }}
            >
              {role.label}
            </button>
          ))}
        </div>

        {/* Pixel/Cozy Illustrated Map Grid */}
        <div
          className="mt-5 rounded-2xl p-4 sm:p-5"
          style={{
            backgroundColor: hexWithAlpha(template.palette.background, 0.68),
            border: `2px dashed ${hexWithAlpha(primary, 0.35)}`,
          }}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {spots.map((spot) => {
              const Icon = spot.icon;
              const isVisited = visited.has(spot.id);
              const isSelected = activeSpot === spot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => visitSpot(spot.id)}
                  className="group relative flex flex-col items-center rounded-2xl p-3.5 text-center transition-all hover:-translate-y-1 cursor-pointer"
                  style={{
                    backgroundColor: isSelected
                      ? hexWithAlpha(primary, 0.22)
                      : hexWithAlpha(surface, 0.92),
                    border: `2px solid ${isSelected ? primary : hexWithAlpha(primary, 0.25)}`,
                  }}
                >
                  <div
                    className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl transition-transform group-hover:scale-110"
                    style={{ backgroundColor: hexWithAlpha(primary, 0.18), color: primary }}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <p className="text-xs sm:text-sm font-semibold">{spot.label}</p>
                  <p className="mt-0.5 text-[11px] opacity-70">{spot.subtitle}</p>
                  {isVisited && (
                    <span
                      className="mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{ backgroundColor: hexWithAlpha(primary, 0.15), color: primary }}
                    >
                      <UserCheck className="h-2.5 w-2.5" /> Dikunjungi
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeSpotObj && (
            <div
              className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-4"
              style={{
                backgroundColor: surface,
                border: `1px solid ${hexWithAlpha(primary, 0.35)}`,
              }}
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: primary }}>
                  {activeSpotObj.title}
                </p>
                <p className="mt-1 text-sm opacity-85 line-clamp-2">{activeSpotObj.detail}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateSection(activeSpotObj.target)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: primary, color: template.palette.buttonText }}
                >
                  Buka Bagian
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSpot(null)}
                  aria-label="Tutup detail lokasi"
                  className="rounded-xl p-2 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs opacity-75">
            Mode interaktif sebagai <strong>{avatar === "family" ? "Keluarga Besar" : avatar === "bride-friend" ? "Sahabat Wanita" : "Sahabat Pria"}</strong>.
          </p>
          <button
            type="button"
            onClick={() => onNavigateSection("couple")}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: primary, color: template.palette.buttonText }}
          >
            Masuk ke Undangan Lengkap
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

// 2. 3D HERITAGE GATE / ADAT NUSANTARA INTERAKTIF
function HeritageGate3D({ template, data, primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  const [tab, setTab] = useState<"filosofi" | "busana" | "jadwal">("filosofi");

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 shadow-lg"
        style={{
          backgroundColor: surface,
          border: `1px solid ${hexWithAlpha(primary, 0.35)}`,
          color: text,
        }}
      >
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
            Warisan Budaya & Kehormatan Adat
          </p>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
            Pendopo Informasi Tamu
          </h2>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {[
            { id: "filosofi", label: "Makna Sakral" },
            { id: "busana", label: "Panduan Busana" },
            { id: "jadwal", label: "Susunan Prosesi" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className="rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer"
              style={{
                backgroundColor: tab === item.id ? primary : hexWithAlpha(primary, 0.12),
                color: tab === item.id ? template.palette.buttonText : text,
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div
          className="mt-5 rounded-2xl p-5 text-center text-sm leading-relaxed"
          style={{ backgroundColor: hexWithAlpha(primary, 0.08), border: `1px solid ${hexWithAlpha(primary, 0.2)}` }}
        >
          {tab === "filosofi" && (
            <p>
              Penyatuan dua keluarga besar dalam doa restu leluhur—melambangkan harmoni, tanggung jawab, dan kasih sayang abadi antara {data.partner1FullName} & {data.partner2FullName}.
            </p>
          )}
          {tab === "busana" && (
            <p>
              Tamu dianjurkan mengenakan busana formal batik, kebaya, atau tenun Nusantara dengan nuansa warna lembut/hangat yang selaras dengan suasana khidmat acara.
            </p>
          )}
          {tab === "jadwal" && (
            <div className="space-y-2">
              <p>
                <strong>{data.akadTitle}:</strong> {data.akadTime || "Pagi hari"} di {data.akadVenue || "Pendopo Utama"}
              </p>
              <button
                type="button"
                onClick={() => onNavigateSection("events")}
                className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4 cursor-pointer"
                style={{ color: primary }}
              >
                Lihat Detail Lokasi & Peta
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// 3. GLASS GARDEN INTERACTIVE (Floral & Botanical / Crystal)
function GlassGardenInteractive({ template, data, primary, surface, text, headingFont }: SubProps) {
  const storyChapters = (data.loveStory || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const blooms = storyChapters.length
    ? storyChapters.slice(0, 4)
    : [
        "Babak I — Pertemuan hangat yang membawa senyum pertama.",
        "Babak II — Langkah bersama melewati musim dan waktu.",
        "Babak III — Janji suci di hadapan kedua keluarga terkasih.",
      ];
  const [selectedBloom, setSelectedBloom] = useState(0);

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 backdrop-blur-md shadow-lg"
        style={{
          backgroundColor: hexWithAlpha(surface, 0.85),
          border: `1px solid ${hexWithAlpha(primary, 0.3)}`,
          color: text,
        }}
      >
        <div className="flex flex-col items-center text-center">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-widest"
            style={{ backgroundColor: hexWithAlpha(primary, 0.14), color: primary }}
          >
            <Flower2 className="h-3.5 w-3.5" />
            Glass Botanical Conservatory
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
            Ketuk Kelopak untuk Membaca Cerita
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {blooms.map((_, idx) => {
            const active = selectedBloom === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedBloom(idx)}
                className="flex flex-col items-center gap-2 rounded-2xl p-4 transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? hexWithAlpha(primary, 0.18) : hexWithAlpha(template.palette.background, 0.65),
                  border: `1.5px solid ${active ? primary : hexWithAlpha(primary, 0.2)}`,
                }}
              >
                <Flower2
                  className={`h-6 w-6 transition-transform ${active ? "scale-110 rotate-12" : ""}`}
                  style={{ color: primary }}
                />
                <span className="text-xs font-semibold">Mekar #{idx + 1}</span>
              </button>
            );
          })}
        </div>

        <div
          className="mt-4 rounded-2xl p-5 text-center text-sm leading-relaxed"
          style={{ backgroundColor: hexWithAlpha(primary, 0.08) }}
        >
          {blooms[selectedBloom]}
        </div>
      </div>
    </section>
  );
}

// 4. CINEMATIC REEL EXPERIENCE
function CinematicReelExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const acts = (data.loveStory || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const scenes = acts.length
    ? acts.slice(0, 3)
    : [
        "Act I — The First Frame: Pertemuan tak terduga yang memulai segalanya.",
        "Act II — The Journey: Dua langkah menyatu dalam satu irama hidup.",
        "Act III — Forever Premiere: Hari janji suci abadi bersama Anda.",
      ];
  const [act, setAct] = useState(0);

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="overflow-hidden rounded-3xl p-6 sm:p-8 shadow-2xl"
        style={{
          backgroundColor: surface,
          border: `1px solid ${hexWithAlpha(primary, 0.35)}`,
          color: text,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4" style={{ borderColor: hexWithAlpha(primary, 0.25) }}>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.25em]" style={{ color: primary }}>
              35mm Feature Presentation
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
              Storyboard Pernikahan
            </h2>
          </div>
          <div className="flex gap-1.5">
            {scenes.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setAct(i)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: act === i ? primary : hexWithAlpha(primary, 0.14),
                  color: act === i ? template.palette.buttonText : text,
                }}
              >
                Act {i + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-[1.1fr_1fr] items-center">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border" style={{ borderColor: hexWithAlpha(primary, 0.3) }}>
            <img
              src={
                data.media[act]?.url ||
                data.coverImageUrl ||
                buildDemoPlaceholderSvg({
                  title: template.name,
                  bgHex: template.palette.background,
                  accentHex: primary,
                  textHex: text,
                })
              }
              alt={`Scene ${act + 1}`}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 top-0 h-3 bg-black/75" />
            <div className="absolute inset-x-0 bottom-0 h-3 bg-black/75" />
            <span className="absolute bottom-4 left-3 rounded bg-black/70 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-white">
              REEL 0{act + 1} • 24FPS
            </span>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: primary }}>
              Scene 0{act + 1} / 0{scenes.length}
            </p>
            <p className="mt-2 text-sm leading-relaxed opacity-90">{scenes[act]}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// 5. LOVE STORYBOOK (Page-Turning Book)
function LoveStorybookExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const rawParagraphs = (data.loveStory || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const pages = [
    {
      title: `Halaman Sampul — ${data.partner1FullName} & ${data.partner2FullName}`,
      body:
        data.closingMessage ||
        "Setiap kisah cinta yang indah dimulai dari niat tulus dan restu orang-orang tercinta.",
    },
    ...(rawParagraphs.length
      ? rawParagraphs.map((p, idx) => ({ title: `Bab ${idx + 1}`, body: p }))
      : [
          {
            title: "Bab 1 — Langkah Awal",
            body: "Dua hati dipertemukan pada waktu terbaik menurut rencana-Nya.",
          },
          {
            title: "Bab 2 — Menuju Pelaminan",
            body: "Hari ini kami mengundang Anda membaca babak baru kehidupan kami.",
          },
        ]),
  ];
  const [pageIdx, setPageIdx] = useState(0);
  const current = pages[pageIdx] ?? pages[0]!;

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 shadow-xl"
        style={{
          backgroundColor: surface,
          border: `1px solid ${hexWithAlpha(primary, 0.35)}`,
          color: text,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" style={{ color: primary }} />
            <h2 className="text-xl sm:text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Love Storybook Digital
            </h2>
          </div>
          <span className="text-xs font-medium opacity-75">
            Halaman {pageIdx + 1} / {pages.length}
          </span>
        </div>

        <div
          className="mt-5 min-h-[170px] rounded-2xl p-6 flex flex-col justify-between transition-all"
          style={{
            backgroundColor: hexWithAlpha(primary, 0.06),
            borderLeft: `4px solid ${primary}`,
          }}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: primary }}>
              {current.title}
            </p>
            <p className="mt-3 text-sm sm:text-base leading-relaxed">{current.body}</p>
          </div>
          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              disabled={pageIdx === 0}
              onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-35 cursor-pointer"
              style={{ backgroundColor: hexWithAlpha(primary, 0.14), color: text }}
            >
              <ChevronLeft className="h-4 w-4" />
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={pageIdx === pages.length - 1}
              onClick={() => setPageIdx((p) => Math.min(pages.length - 1, p + 1))}
              className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-35 cursor-pointer"
              style={{ backgroundColor: primary, color: template.palette.buttonText }}
            >
              Balik Halaman
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// 6. CELESTIAL CONSTELLATION EXPERIENCE
function CelestialConstellationExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const stars = [
    { label: "Bintang Takdir", x: "18%", y: "28%", text: `${data.partner1FullName} & ${data.partner2FullName}` },
    { label: "Akad Suci", x: "48%", y: "52%", text: `${data.akadTitle}: ${data.akadVenue || "Lokasi Sakral"}` },
    { label: "Resepsi Cahaya", x: "78%", y: "32%", text: `${data.receptionTitle}: ${data.receptionTime || "Malam Berbintang"}` },
  ];
  const [selectedStar, setSelectedStar] = useState(0);

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 shadow-xl"
        style={{
          backgroundColor: surface,
          border: `1px solid ${hexWithAlpha(primary, 0.35)}`,
          color: text,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: primary }}>
              Celestial Orbit Sky Map
            </p>
            <h2 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Ketuk Bintang Konstelasi Kami
            </h2>
          </div>
          <MoonStar className="h-6 w-6" style={{ color: primary }} />
        </div>

        <div
          className="relative mt-5 h-44 rounded-2xl overflow-hidden"
          style={{
            background: "radial-gradient(circle at 50% 45%, rgba(99,114,196,0.22), rgba(9,12,28,0.88))",
            border: `1px solid ${hexWithAlpha(primary, 0.3)}`,
          }}
        >
          <svg className="absolute inset-0 h-full w-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline points="18,28 48,52 78,32" fill="none" stroke={primary} strokeWidth="0.6" strokeDasharray="2 2" opacity="0.7" />
          </svg>
          {stars.map((star, idx) => (
            <button
              key={star.label}
              type="button"
              onClick={() => setSelectedStar(idx)}
              style={{ left: star.x, top: star.y, color: "#FFFFFF" }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 cursor-pointer"
            >
              <span
                className={`h-5 w-5 rounded-full transition-transform ${selectedStar === idx ? "scale-125" : "scale-100"}`}
                style={{
                  backgroundColor: primary,
                  boxShadow: `0 0 16px ${primary}`,
                }}
              />
              <span className="rounded bg-black/60 px-2 py-0.5 text-[10px] font-medium whitespace-nowrap">
                {star.label}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl px-4 py-3 text-sm text-center" style={{ backgroundColor: hexWithAlpha(primary, 0.12) }}>
          <strong>{stars[selectedStar]!.label}:</strong> {stars[selectedStar]!.text}
        </div>
      </div>
    </section>
  );
}

// 7. ISLAMIC ARCH EXPERIENCE
function IslamicArchExperience({ primary, surface, text, headingFont }: SubProps) {
  const [lanternLit, setLanternLit] = useState(true);

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 text-center transition-all"
        style={{
          backgroundColor: surface,
          border: `1px solid ${hexWithAlpha(primary, 0.4)}`,
          boxShadow: lanternLit ? `0 0 40px ${hexWithAlpha(primary, 0.16)}` : undefined,
          color: text,
        }}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
          Doa Keberkahan Pernikahan
        </p>
        <h2 className="mt-2 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
          Sakinah, Mawaddah, Warahmah
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed opacity-85">
          &ldquo;Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri agar kamu cenderung dan merasa tenteram kepadanya.&rdquo; (QS. Ar-Rum: 21)
        </p>
        <button
          type="button"
          onClick={() => setLanternLit((v) => !v)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: hexWithAlpha(primary, 0.16), color: primary }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {lanternLit ? "Cahaya Lentera Aktif" : "Nyalakan Lentera Doa"}
        </button>
      </div>
    </section>
  );
}

// 8. ROYAL SEAL EXPERIENCE
function RoyalSealExperience({ data, primary, surface, text, headingFont }: SubProps) {
  const [revealed, setRevealed] = useState(false);
  const initials = `${data.partner1FullName.charAt(0).toUpperCase()} & ${data.partner2FullName.charAt(0).toUpperCase()}`;

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 text-center"
        style={{
          backgroundColor: surface,
          border: `1px solid ${hexWithAlpha(primary, 0.38)}`,
          color: text,
        }}
      >
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className="mx-auto flex h-20 w-20 flex-col items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 cursor-pointer"
          style={{
            backgroundColor: primary,
            color: "#1B150E",
            border: `3px double ${hexWithAlpha("#FFFFFF", 0.55)}`,
          }}
        >
          <Stamp className="h-5 w-5 mb-0.5" />
          <span className="text-xs font-bold tracking-widest">{initials}</span>
        </button>

        <h3 className="mt-4 text-xl sm:text-2xl font-semibold" style={{ fontFamily: headingFont }}>
          Royal Monogram Invitation
        </h3>
        <p className="mt-2 text-xs sm:text-sm opacity-80">
          {revealed
            ? `Kehadiran Anda menjadi kehormatan agung bagi keluarga ${data.partner1FullName} & ${data.partner2FullName}. Kenakan busana formal terbaik Anda.`
            : "Ketuk segel kerajaan di atas untuk membuka catatan kehormatan VIP & panduan dress code."}
        </p>
      </div>
    </section>
  );
}

// 9. EDITORIAL LOOKBOOK EXPERIENCE
function EditorialLookbookExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const [tab, setTab] = useState<"editorial" | "venue" | "attire">("editorial");

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.25)}`, color: text }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
              Editorial Wedding Issue
            </p>
            <h2 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Lookbook &amp; Catatan Tamu
            </h2>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { id: "editorial", label: "Prolog" },
                { id: "venue", label: "Lokasi" },
                { id: "attire", label: "Dress Code" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: tab === item.id ? primary : hexWithAlpha(primary, 0.1),
                  color: tab === item.id ? template.palette.buttonText : text,
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed opacity-85">
          {tab === "editorial" &&
            (data.closingMessage ||
              `Edisi khusus merayakan penyatuan hati ${data.partner1FullName} dan ${data.partner2FullName} bersama sahabat dan keluarga terdekat.`)}
          {tab === "venue" &&
            `${data.akadVenue || "Venue Utama"} — ${data.akadAddress || "Lokasi tertera pada peta undangan digital."} Tersedia area parkir & penyambut tamu.`}
          {tab === "attire" &&
            "Attire Note: Semi-formal / Cocktail / Earth & Ivory Tones agar berpadu harmonis dengan nuansa ruangan acara."}
        </p>
      </div>
    </section>
  );
}

// 10. DESTINATION GUIDE EXPERIENCE
function DestinationGuideExperience({ data, primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.3)}`, color: text }}
      >
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5" style={{ color: primary }} />
          <h2 className="text-2xl font-semibold" style={{ fontFamily: headingFont }}>
            Panduan Destinasi &amp; Perjalanan
          </h2>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3 text-sm">
          <div className="rounded-2xl p-4" style={{ backgroundColor: hexWithAlpha(primary, 0.08) }}>
            <MapPin className="h-4 w-4 mb-2" style={{ color: primary }} />
            <p className="font-semibold">Lokasi Acara</p>
            <p className="mt-1 text-xs opacity-80">{data.receptionVenue || data.akadVenue || "Lihat Peta"}</p>
          </div>
          <div className="rounded-2xl p-4" style={{ backgroundColor: hexWithAlpha(primary, 0.08) }}>
            <ShieldCheck className="h-4 w-4 mb-2" style={{ color: primary }} />
            <p className="font-semibold">Busana &amp; Kenyamanan</p>
            <p className="mt-1 text-xs opacity-80">Bahan breathable ringan & alas kaki nyaman untuk area outdoor.</p>
          </div>
          <div className="rounded-2xl p-4 flex flex-col justify-between" style={{ backgroundColor: hexWithAlpha(primary, 0.08) }}>
            <div>
              <Calendar className="h-4 w-4 mb-2" style={{ color: primary }} />
              <p className="font-semibold">Konfirmasi Kehadiran</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection("rsvp")}
              className="mt-2 text-left text-xs font-semibold underline cursor-pointer"
              style={{ color: primary }}
            >
              Isi RSVP Sekarang →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// 11. LETTER FOLD EXPERIENCE
function LetterFoldExperience({ data, primary, surface, text, headingFont }: SubProps) {
  const [unfolded, setUnfolded] = useState(false);

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 text-center"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.28)}`, color: text }}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: primary }}>
          Pesan Hangat Mempelai
        </p>
        <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
          Sepucuk Surat Untuk Anda
        </h3>
        {unfolded ? (
          <div className="mt-4 rounded-2xl p-5 text-sm leading-relaxed text-left" style={{ backgroundColor: hexWithAlpha(primary, 0.07) }}>
            <p>Sahabat &amp; Keluarga Tercinta,</p>
            <p className="mt-2">
              {data.closingMessage ||
                `Melangkah menuju pelaminan adalah impian yang semakin bermakna dengan kehadiran Anda di hari bahagia kami.`}
            </p>
            <p className="mt-3 font-semibold" style={{ color: primary }}>
              Dengan penuh cinta, {data.partner1FullName} &amp; {data.partner2FullName}
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setUnfolded(true)}
            className="mt-4 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: primary, color: "#FFFFFF" }}
          >
            Buka Lipatan Surat
          </button>
        )}
      </div>
    </section>
  );
}

// 12. STORY CARDS EXPERIENCE
function StoryCardsExperience({ data, primary, surface, text, headingFont }: SubProps) {
  const stories = (data.loveStory || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const cards = stories.length
    ? stories
    : [
        "Pertemuan Pertama — Momen awal yang sederhana namun membekas selamanya.",
        "Janji Bertumbuh — Berkomitmen saling menjaga dalam suka dan duka.",
      ];
  const [index, setIndex] = useState(0);

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.28)}`, color: text }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5" style={{ color: primary }} />
            <h3 className="text-xl sm:text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Kartu Kenangan
            </h3>
          </div>
          <span className="text-xs opacity-70">
            {index + 1} / {cards.length}
          </span>
        </div>
        <p className="mt-4 min-h-[72px] rounded-2xl p-4 text-sm leading-relaxed" style={{ backgroundColor: hexWithAlpha(primary, 0.08) }}>
          {cards[index]}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + cards.length) % cards.length)}
            className="rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: hexWithAlpha(primary, 0.12), color: text }}
          >
            Kartu Sebelumnya
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % cards.length)}
            className="rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: primary, color: "#FFFFFF" }}
          >
            Kartu Berikutnya →
          </button>
        </div>
      </div>
    </section>
  );
}

// 11. LOVE MUSEUM (Galeri Ruang Pameran Cinta)
function LoveMuseumExperience({ data, primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  const [wing, setWing] = useState(0);
  const storyParts = (data.loveStory || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const exhibits = [
    {
      room: "Sayap I · Pertama Bertemu",
      caption: storyParts[0] || "Pertemuan pertama yang diabadikan layaknya kurasi karya seni klasik.",
      year: "Babak I",
      target: "love-story",
    },
    {
      room: "Sayap II · Janji Sehidup Semati",
      caption: storyParts[1] || "Lamaran intim di antara cahaya galeri dan doa keluarga besar.",
      year: "Babak II",
      target: "couple",
    },
    {
      room: "Sayap III · Hari Pernikahan",
      caption: data.akadVenue ? `Resepsi & Akad di ${data.akadVenue}` : "Puncak perayaan cinta yang hangat dan penuh syukur.",
      year: "The Wedding",
      target: "events",
    },
  ];
  const current = exhibits[wing] ?? exhibits[0]!;

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 shadow-md"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.28)}`, color: text }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
              Curated Love Exhibition
            </p>
            <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Museum Perjalanan Cinta
            </h3>
          </div>
          <div className="flex gap-1.5">
            {exhibits.map((ex, i) => (
              <button
                key={ex.room}
                type="button"
                onClick={() => setWing(i)}
                className="rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: wing === i ? primary : hexWithAlpha(primary, 0.1),
                  color: wing === i ? "#FFFFFF" : text,
                }}
              >
                Ruang {i + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5 rounded-2xl border p-5" style={{ borderColor: hexWithAlpha(primary, 0.22), backgroundColor: hexWithAlpha(primary, 0.05) }}>
          <div className="flex items-center justify-between text-xs font-medium opacity-75">
            <span>{current.room}</span>
            <span>{current.year}</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed">{current.caption}</p>
          <button
            type="button"
            onClick={() => onNavigateSection(current.target)}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold underline cursor-pointer"
            style={{ color: primary }}
          >
            Kunjungi Bagian Terkait →
          </button>
        </div>
      </div>
    </section>
  );
}

// 12. VINTAGE POSTCARD (Kartu Pos Perangko Vintage)
function VintagePostcardExperience({ data, primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  const [stamped, setStamped] = useState(false);

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div
        className="rounded-3xl border-2 border-dashed p-6 sm:p-8"
        style={{ backgroundColor: surface, borderColor: hexWithAlpha(primary, 0.4), color: text }}
      >
        <div className="grid gap-5 sm:grid-cols-[1.3fr_1fr] items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
              Airmail Postcard • EverAfter
            </p>
            <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Kartu Pos Undangan
            </h3>
            <p className="mt-2 text-sm leading-relaxed opacity-85">
              Untuk tamu terhormat dari {data.partner1FullName} &amp; {data.partner2FullName}. Beri cap perangko untuk mengirim doa restu secara langsung.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStamped((s) => !s)}
                className="rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: primary, color: "#FFFFFF" }}
              >
                {stamped ? "Perangko Terpasang ✓" : "Pasang Cap Perangko"}
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection("rsvp")}
                className="rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ borderColor: hexWithAlpha(primary, 0.35), color: text }}
              >
                Balas via RSVP
              </button>
            </div>
          </div>
          <div
            className="flex flex-col items-center justify-center rounded-2xl border p-4 text-center"
            style={{ borderColor: hexWithAlpha(primary, 0.35), backgroundColor: hexWithAlpha(primary, 0.06) }}
          >
            <div
              className="flex h-20 w-16 items-center justify-center rounded border-2 border-dotted text-xs font-bold transition-transform"
              style={{
                borderColor: primary,
                transform: stamped ? "rotate(-6deg) scale(1.06)" : "rotate(0deg)",
                color: primary,
              }}
            >
              {stamped ? "SAH ✓" : "POST"}
            </div>
            <p className="mt-2 text-[11px] opacity-75">{data.akadVenue || "Tempat Pernikahan"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// 13. PAPER THEATRE (Panggung Kertas Pop-Up Interaktif)
function PaperTheatreExperience({ data, primary, surface, text, headingFont }: SubProps) {
  const [act, setAct] = useState(0);
  const storyParts = (data.loveStory || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const scenes = ["Babak Pembuka: Pertemuan", "Babak Kedua: Lamaran", "Babak Puncak: Akad & Resepsi"];

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="overflow-hidden rounded-3xl p-6 sm:p-8 text-center"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.3)}`, color: text }}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
          Pop-Up Paper Theatre
        </p>
        <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
          {scenes[act]}
        </h3>
        <p className="mx-auto mt-2 max-w-xl text-sm opacity-85">
          {storyParts[act] || "Setiap lapisan siluet kertas menyingkap babak indah perjalanan cinta kedua mempelai."}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          {scenes.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setAct(idx)}
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: act === idx ? primary : hexWithAlpha(primary, 0.1),
                color: act === idx ? "#FFFFFF" : text,
              }}
            >
              Babak {idx + 1}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// 14. ENCHANTED FOREST (Jejak Kunang-Kunang Hutan Cahaya)
function EnchantedForestExperience({ primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  const [litIdx, setLitIdx] = useState<number>(0);
  const lanterns = [
    { label: "Lentera Harapan", msg: "Semoga langkah keluarga baru selalu diterangi berkah.", target: "wishes" },
    { label: "Lentera Jadwal", msg: "Ketahui jam & titik lokasi acara akad serta resepsi.", target: "events" },
    { label: "Lentera Kehadiran", msg: "Konfirmasikan kehadiran Anda agar kami siap menyambut.", target: "rsvp" },
  ];
  const active = lanterns[litIdx] ?? lanterns[0]!;

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 text-center"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.32)}`, color: text }}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
          Enchanted Firefly Trail
        </p>
        <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
          Taman Lentera Cahaya
        </h3>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          {lanterns.map((l, i) => (
            <button
              key={l.label}
              type="button"
              onClick={() => setLitIdx(i)}
              className="rounded-2xl border px-4 py-2.5 text-xs font-semibold cursor-pointer transition-all"
              style={{
                borderColor: litIdx === i ? primary : hexWithAlpha(primary, 0.25),
                backgroundColor: litIdx === i ? hexWithAlpha(primary, 0.16) : "transparent",
                color: text,
              }}
            >
              ✨ {l.label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm opacity-85">{active.msg}</p>
        <button
          type="button"
          onClick={() => onNavigateSection(active.target)}
          className="mt-3 text-xs font-semibold underline cursor-pointer"
          style={{ color: primary }}
        >
          Menuju {active.label.replace("Lentera ", "")} →
        </button>
      </div>
    </section>
  );
}

// 15. FLOATING ISLAND (Peta Pulau Melayang 3D)
function FloatingIslandExperience({ primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  const islands = [
    { name: "Pulau Akad", target: "events", note: "Sakral & penuh doa" },
    { name: "Pulau Galeri", target: "gallery", note: "Koleksi momen terbaik" },
    { name: "Pulau Ucapan", target: "wishes", note: "Kirim doa & restu" },
  ];

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.28)}`, color: text }}
      >
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
            Floating Sky Islands
          </p>
          <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
            Peta Pulau Perayaan
          </h3>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {islands.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => onNavigateSection(item.target)}
              className="rounded-2xl border p-4 text-left transition-transform hover:-translate-y-1 cursor-pointer"
              style={{ borderColor: hexWithAlpha(primary, 0.3), backgroundColor: hexWithAlpha(primary, 0.06) }}
            >
              <p className="text-sm font-semibold" style={{ color: primary }}>{item.name}</p>
              <p className="mt-1 text-xs opacity-80">{item.note}</p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// 16. FOREVER UNIVERSE (Galaksi Kenangan & Bintang Janji)
function ForeverUniverseExperience({ data, primary, surface, text, headingFont }: SubProps) {
  const [selectedStar, setSelectedStar] = useState(0);
  const stars = [
    { name: "Bintang Janji", text: `Berjanji saling menjaga dalam suka dan duka — ${data.partner1FullName} & ${data.partner2FullName}.` },
    { name: "Bintang Doa", text: "Semoga Allah / Tuhan melimpahkan rahmat dan kebahagiaan tanpa henti." },
    { name: "Bintang Tamu", text: "Kehadiran serta doa restu Anda menyempurnakan semesta hari bahagia kami." },
  ];

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div
        className="rounded-3xl p-6 sm:p-8 text-center"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.3)}`, color: text }}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
          Forever Universe Constellation
        </p>
        <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
          Rasi Bintang Kenangan
        </h3>
        <div className="mt-4 flex justify-center gap-2">
          {stars.map((st, idx) => (
            <button
              key={st.name}
              type="button"
              onClick={() => setSelectedStar(idx)}
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: selectedStar === idx ? primary : hexWithAlpha(primary, 0.12),
                color: selectedStar === idx ? "#FFFFFF" : text,
              }}
            >
              ★ {st.name}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed opacity-85">{stars[selectedStar]?.text}</p>
      </div>
    </section>
  );
}

// 17. MOUNTAIN JOURNEY (Jejak Pendakian & Etape Alam Menuju Pelaminan)
function MountainJourneyExperience({ template, primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  const [stageIdx, setStageIdx] = useState(0);
  const stages = [
    {
      alt: "Basecamp",
      title: "Etape I · Langkah Pertama",
      desc: "Seperti memulai perjalanan menembus kabut pagi, kami belajar saling menggenggam erat sejak awal perjumpaan.",
      target: "couple",
    },
    {
      alt: "Savana Tengah",
      title: "Etape II · Melewati Sabana",
      desc: "Setiap tanjakan dan jeda di antara pepohonan mengajari kami arti kesabaran dan kesetiaan.",
      target: "love-story",
    },
    {
      alt: template.destinationMeta?.elevationOrFeature || "Puncak Janji",
      title: "Etape III · Puncak Hari Bahagia",
      desc: `Kini tiba saatnya mengikat janji suci di ${template.destinationMeta?.region || "alam terbuka"}.`,
      target: "events",
    },
  ];
  const current = stages[stageIdx] ?? stages[0]!;

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="ea-shadow-float ea-paper-grain rounded-3xl p-6 sm:p-8"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.2)}`, color: text }}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
              Mountain Journey • {template.destinationMeta?.region || "Nusantara"}
            </p>
            <h3 className="mt-1 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
              Jejak Perjalanan Kami
            </h3>
          </div>
          <span className="text-xs font-medium opacity-75">{current.alt}</span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          {stages.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStageIdx(idx)}
              className="rounded-2xl border px-3 py-2.5 text-left text-xs transition-all cursor-pointer"
              style={{
                borderColor: stageIdx === idx ? primary : hexWithAlpha(primary, 0.18),
                backgroundColor: stageIdx === idx ? hexWithAlpha(primary, 0.1) : "transparent",
              }}
            >
              <p className="text-[10px] uppercase tracking-wider opacity-70">{s.alt}</p>
              <p className="mt-0.5 font-semibold truncate">{s.title.split("·")[1]?.trim()}</p>
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl p-4 sm:p-5" style={{ backgroundColor: hexWithAlpha(primary, 0.06) }}>
          <p className="text-sm font-semibold" style={{ color: primary }}>{current.title}</p>
          <p className="mt-1.5 text-sm leading-relaxed opacity-85">{current.desc}</p>
          <button
            type="button"
            onClick={() => onNavigateSection(current.target)}
            className="mt-3 text-xs font-semibold underline cursor-pointer"
            style={{ color: primary }}
          >
            Lihat detail bagian →
          </button>
        </div>
      </div>
    </section>
  );
}

// 18. SUMMIT REVEAL (Singkap Panorama Puncak)
function SummitRevealExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const [mistCleared, setMistCleared] = useState(false);
  const photo =
    data.coverImageUrl ||
    data.media[0]?.url ||
    buildDemoPlaceholderSvg({
      title: template.name,
      bgHex: template.palette.background,
      accentHex: primary,
      textHex: text,
    });

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="ea-shadow-ambient rounded-3xl overflow-hidden"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.2)}`, color: text }}
      >
        <div className="relative h-60 sm:h-72 overflow-hidden">
          <img
            src={photo}
            alt={template.name}
            className="h-full w-full object-cover transition-all duration-700"
            style={{
              filter: mistCleared ? "blur(0px) brightness(1)" : "blur(4px) brightness(0.88)",
              transform: mistCleared ? "scale(1.02)" : "scale(1)",
            }}
          />
          <div
            className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center transition-opacity duration-500"
            style={{
              background: `linear-gradient(180deg, transparent 10%, ${hexWithAlpha("#0D1512", mistCleared ? 0.35 : 0.6)} 100%)`,
              color: "#FAF8F5",
            }}
          >
            <p className="text-[11px] uppercase tracking-[0.26em] opacity-90">
              {template.destinationMeta?.coordinates || "Indonesian Highland"}
            </p>
            <h3 className="mt-1 text-2xl sm:text-3xl font-semibold" style={{ fontFamily: headingFont }}>
              {mistCleared ? template.destinationMeta?.elevationOrFeature || template.name : "Singkap Kabut Puncak"}
            </h3>
            <button
              type="button"
              onClick={() => setMistCleared((v) => !v)}
              className="ea-btn-editorial mt-4 rounded-full px-5 py-2 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: primary, color: "#FFFFFF" }}
            >
              {mistCleared ? "Tutup Kabut Pagi" : "Singkap Panorama"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// 19. CAMP UNDER STARS (Berkemah di Bawah Bintang & Doa Malam)
function CampUnderStarsExperience({ data, primary, surface, text, headingFont, onNavigateSection }: SubProps) {
  const [lanternLit, setLanternLit] = useState(0);
  const campfireNotes = [
    `Doa di bawah langit berbintang: semoga rumah tangga ${data.partner1FullName} & ${data.partner2FullName} selalu hangat dan teduh.`,
    "Silakan isi konfirmasi kehadiran Anda agar kami dapat menyiapkan tempat terbaik.",
    "Kirimkan ucapan hangat layaknya lentera malam bagi kedua mempelai.",
  ];

  return (
    <section className="mx-auto max-w-3xl px-4 py-10">
      <div
        className="ea-shadow-float rounded-3xl p-6 sm:p-8 text-center"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.22)}`, color: text }}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
          Camp Under Stars
        </p>
        <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
          Lentera Malam di Bawah Bintang
        </h3>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {["Api Unggun Janji", "Undangan Hadir", "Titip Doa"].map((lbl, idx) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setLanternLit(idx)}
              className="rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer"
              style={{
                backgroundColor: lanternLit === idx ? primary : hexWithAlpha(primary, 0.1),
                color: lanternLit === idx ? "#FFFFFF" : text,
              }}
            >
              ✦ {lbl}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed opacity-85">{campfireNotes[lanternLit]}</p>
        <button
          type="button"
          onClick={() => onNavigateSection(lanternLit === 1 ? "rsvp" : "wishes")}
          className="mt-3 text-xs font-semibold underline cursor-pointer"
          style={{ color: primary }}
        >
          {lanternLit === 1 ? "Konfirmasi Kehadiran →" : "Tulis Ucapan & Doa →"}
        </button>
      </div>
    </section>
  );
}

// 20. ADVENTURE JOURNAL (Jurnal Perjalanan Editorial)
function AdventureJournalExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const [entry, setEntry] = useState(0);
  const parts = (data.loveStory || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const entries = [
    { page: "Catatan 01", text: parts[0] || template.destinationMeta?.narrativeQuote || "Setiap langkah bersama menuliskan kisah baru." },
    { page: "Catatan 02", text: parts[1] || "Dari persahabatan hangat hingga kesungguhan untuk melangkah seumur hidup." },
    { page: "Catatan 03", text: parts[2] || "Dengan restu keluarga, kami menanti kehadiran Anda di hari istimewa ini." },
  ];

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="ea-shadow-ambient ea-paper-grain rounded-3xl border p-6 sm:p-8"
        style={{ backgroundColor: surface, borderColor: hexWithAlpha(primary, 0.22), color: text }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: hexWithAlpha(primary, 0.16) }}>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: primary }}>
              Adventure Field Journal
            </p>
            <h3 className="text-xl sm:text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Lembar Cerita — {template.destinationMeta?.region || template.name}
            </h3>
          </div>
          <div className="flex gap-1.5">
            {entries.map((e, i) => (
              <button
                key={e.page}
                type="button"
                onClick={() => setEntry(i)}
                className="rounded-full px-3 py-1 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: entry === i ? primary : hexWithAlpha(primary, 0.1),
                  color: entry === i ? "#FFFFFF" : text,
                }}
              >
                0{i + 1}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-4 text-sm sm:text-base italic leading-relaxed opacity-90">
          &ldquo;{entries[entry]?.text}&rdquo;
        </p>
      </div>
    </section>
  );
}

// 21. SUNRISE EXPERIENCE (Gradual Golden Dawn Slider)
function SunriseExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const [dawnLevel, setDawnLevel] = useState(65);
  const photo =
    data.coverImageUrl ||
    data.media[0]?.url ||
    buildDemoPlaceholderSvg({
      title: template.name,
      bgHex: template.palette.background,
      accentHex: primary,
      textHex: text,
    });

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="ea-shadow-float rounded-3xl p-5 sm:p-7"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.2)}`, color: text }}
      >
        <div className="grid gap-5 md:grid-cols-[1.15fr_1fr] items-center">
          <div className="ea-shadow-photo relative h-52 overflow-hidden rounded-2xl">
            <img
              src={photo}
              alt={template.name}
              className="h-full w-full object-cover transition-all duration-300"
              style={{
                filter: `brightness(${0.72 + (dawnLevel / 100) * 0.42}) saturate(${0.85 + (dawnLevel / 100) * 0.25})`,
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 85%, ${hexWithAlpha("#E3A857", (dawnLevel / 100) * 0.36)}, transparent 70%)`,
              }}
            />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
              Sunrise Experience
            </p>
            <h3 className="mt-1 text-2xl font-semibold" style={{ fontFamily: headingFont }}>
              Cahaya Fajar Hari Bahagia
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed opacity-85">
              Geser pencahayaan fajar untuk melihat peralihan suasana dari kabut dini hari ke hangatnya pagi pernikahan.
            </p>
            <div className="mt-4">
              <input
                type="range"
                min={15}
                max={100}
                value={dawnLevel}
                onChange={(e) => setDawnLevel(Number(e.target.value))}
                aria-label="Intensitas cahaya matahari terbit"
                className="w-full accent-current cursor-pointer"
                style={{ color: primary }}
              />
              <div className="mt-1 flex justify-between text-[10px] opacity-70">
                <span>Fajar Teduh</span>
                <span>Golden Sunrise ({dawnLevel}%)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// 22. NATURE PARALLAX (Komposisi Berlapis Foto & Kartu Mengambang)
function NatureParallaxExperience({ template, data, primary, surface, text, headingFont }: SubProps) {
  const [layerMode, setLayerMode] = useState<"horizon" | "portrait">("horizon");
  const photo =
    data.coverImageUrl ||
    data.media[0]?.url ||
    buildDemoPlaceholderSvg({
      title: template.name,
      bgHex: template.palette.background,
      accentHex: primary,
      textHex: text,
    });

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      <div
        className="ea-shadow-ambient rounded-3xl p-5 sm:p-8"
        style={{ backgroundColor: surface, border: `1px solid ${hexWithAlpha(primary, 0.2)}`, color: text }}
      >
        <div className="relative overflow-hidden rounded-2xl">
          <div className="ea-shadow-photo h-64 sm:h-72 w-full overflow-hidden rounded-2xl">
            <img
              src={layerMode === "horizon" ? photo : data.partner1PhotoUrl || photo}
              alt={template.name}
              className="h-full w-full object-cover transition-transform duration-700"
              style={{ transform: layerMode === "horizon" ? "scale(1.01)" : "scale(1.06)" }}
            />
          </div>
          <div
            className="ea-shadow-float ea-animate-float relative mx-4 -mt-12 rounded-2xl border p-4 sm:mx-8 sm:p-5 backdrop-blur-md"
            style={{
              backgroundColor: hexWithAlpha(surface, 0.94),
              borderColor: hexWithAlpha(primary, 0.24),
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: primary }}>
                  Nature Layered View • {template.destinationMeta?.elevationOrFeature || template.categoryLabel}
                </p>
                <p className="mt-0.5 text-base sm:text-lg font-semibold" style={{ fontFamily: headingFont }}>
                  {template.destinationMeta?.narrativeQuote || "Alam menjadi saksi ketulusan dua hati."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLayerMode((m) => (m === "horizon" ? "portrait" : "horizon"))}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: primary, color: "#FFFFFF" }}
              >
                {layerMode === "horizon" ? "Fokus Mempelai" : "Fokus Panorama"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
