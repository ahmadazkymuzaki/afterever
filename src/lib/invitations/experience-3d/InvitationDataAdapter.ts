import {
  ALL_MANSION_ROOMS,
  DEFAULT_EXPERIENCE_3D_CONFIG,
  isSafeExternalHttpUrl,
  type Experience3DStudioConfig,
  type InvitationRenderData,
  type MansionRoomId,
  type PersonalizedGuestInfo,
  type StudioCustomization,
} from "@/lib/invitations/types";

export interface StoryChapter3D {
  id: string;
  index: number;
  label: string;
  title: string;
  body: string;
}

export interface GalleryFrame3D {
  id: string;
  url: string;
  caption: string;
  zone: "gallery" | "garden";
}

export interface EventDetail3D {
  key: "akad" | "reception";
  title: string;
  dateFormatted: string;
  timeText: string;
  venue: string;
  address: string;
}

export interface RsvpWishItem3D {
  id: string;
  guestName: string;
  status: string;
  message: string | null;
  submittedAt: string;
}

export interface RsvpSubmissionPayload3D {
  guestName: string;
  phone?: string;
  status: "ATTENDING" | "NOT_ATTENDING" | "MAYBE";
  attendingCount: number;
  message?: string;
}

export interface Adapted3DWorldData {
  slug: string;
  mode: "demo" | "preview" | "live";
  coupleTitle: string;
  shortInitials: string;
  headline: string;
  openingHeadline: string;
  greetingPrefix: string;
  greetingTitle: string;
  greetingBody: string;
  partner1: {
    fullName: string;
    parents: string | null;
    photoUrl: string | null;
  };
  partner2: {
    fullName: string;
    parents: string | null;
    photoUrl: string | null;
  };
  coverImageUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontHeading: string;
  fontBody: string;
  storyChapters: StoryChapter3D[];
  galleryFrames: GalleryFrame3D[];
  events: EventDetail3D[];
  countdownTargetIso: string | null;
  countdownLabel: string;
  googleMapsUrl: string | null;
  liveStream: {
    url: string;
    title: string;
    time: string;
  } | null;
  gift: {
    enabled: boolean;
    bankName: string | null;
    bankAccountNo: string | null;
    bankAccountName: string | null;
    qrisImageUrl: string | null;
    shippingAddress: string | null;
  };
  music: {
    enabled: boolean;
    url: string | null;
    title: string | null;
    volume: number;
    loop: boolean;
    autoplayAfterOpen: boolean;
    startSeconds: number;
  };
  personalizedGuest: PersonalizedGuestInfo | null;
  initialWishes: RsvpWishItem3D[];
  showRsvp: boolean;
  showGuestbook: boolean;
  showCountdown: boolean;
  experience3d: Experience3DStudioConfig;
  activeRooms: MansionRoomId[];
  orderedRooms: MansionRoomId[];
  startRoom: MansionRoomId;
  submitRsvp: (payload: RsvpSubmissionPayload3D) => Promise<RsvpWishItem3D>;
}

function formatDateIndonesian(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

function getInitials(name1: string, name2: string): string {
  const c1 = name1.trim().charAt(0).toUpperCase() || "A";
  const c2 = name2.trim().charAt(0).toUpperCase() || "B";
  return `${c1} & ${c2}`;
}

function buildStoryChapters(
  loveStory: string | null,
  coupleTitle: string,
  primaryDateText: string
): StoryChapter3D[] {
  const cleaned = (loveStory || "").trim();
  if (!cleaned) {
    return [
      {
        id: "chapter-1",
        index: 0,
        label: "Bab 01",
        title: "Pertemuan Pertama",
        body: `Perjalanan kasih ${coupleTitle} berawal dari ketulusan yang bertumbuh hingga hari bahagia.`,
      },
      {
        id: "chapter-2",
        index: 1,
        label: "Bab 02",
        title: "Langkah Menuju Pelaminan",
        body: primaryDateText
          ? `Doa restu keluarga mengantarkan kedua mempelai menuju ikatan suci pada ${primaryDateText}.`
          : "Doa restu kedua keluarga mengantarkan langkah menuju ikatan suci pernikahan.",
      },
    ];
  }

  const rawChunks = cleaned
    .split(/\n{2,}|\r?\n(?=[•\-*\d]+\s*[\).:]?)/)
    .map((s) => s.replace(/^[•\-*\s]+/, "").trim())
    .filter(Boolean);

  const chunks =
    rawChunks.length >= 2
      ? rawChunks.slice(0, 5)
      : cleaned
          .split(/(?<=[.!?])\s+/)
          .reduce<string[]>((acc, sentence) => {
            const trimmed = sentence.trim();
            if (!trimmed) return acc;
            if (acc.length === 0 || acc[acc.length - 1]!.length > 130) {
              acc.push(trimmed);
            } else {
              acc[acc.length - 1] = `${acc[acc.length - 1]} ${trimmed}`;
            }
            return acc;
          }, [])
          .slice(0, 5);

  const defaultTitles = [
    "Awal Perjumpaan",
    "Tumbuh Bersama",
    "Komitmen & Lamaran",
    "Janji Suci",
    "Babak Baru",
  ];

  return (chunks.length > 0 ? chunks : [cleaned]).map((body, idx) => {
    const colonSplit = body.match(/^([^:\n]{3,42}):\s+([\s\S]+)$/);
    return {
      id: `chapter-${idx + 1}`,
      index: idx,
      label: `Bab 0${idx + 1}`,
      title: colonSplit ? colonSplit[1]!.trim() : defaultTitles[idx] || `Kisah ${idx + 1}`,
      body: colonSplit ? colonSplit[2]!.trim() : body,
    };
  });
}

function buildGalleryFrames(data: InvitationRenderData): GalleryFrame3D[] {
  const candidates: GalleryFrame3D[] = [];
  const seen = new Set<string>();

  for (const m of data.media) {
    if (!m.url || seen.has(m.url)) continue;
    seen.add(m.url);
    candidates.push({
      id: m.id,
      url: m.url,
      caption: m.caption || `${data.partner1FullName} & ${data.partner2FullName}`,
      zone: candidates.length < 6 ? "gallery" : "garden",
    });
  }

  const extras: Array<{ url: string | null; caption: string }> = [
    { url: data.coverImageUrl, caption: `Potret Utama — ${data.partner1FullName} & ${data.partner2FullName}` },
    { url: data.partner1PhotoUrl, caption: data.partner1FullName },
    { url: data.partner2PhotoUrl, caption: data.partner2FullName },
  ];

  for (let i = 0; i < extras.length; i++) {
    const ex = extras[i]!;
    if (ex.url && !seen.has(ex.url) && candidates.length < 10) {
      seen.add(ex.url);
      candidates.push({
        id: `portrait-frame-${i}`,
        url: ex.url,
        caption: ex.caption,
        zone: candidates.length < 6 ? "gallery" : "garden",
      });
    }
  }

  return candidates.slice(0, 10);
}

/**
 * Pure, tenant-safe adapter translating DB InvitationRenderData + StudioCustomization
 * into the domain model consumed by Royal Wedding Mansion 3D + Hybrid 2D UI.
 */
export function adaptInvitationTo3DWorld(
  data: InvitationRenderData,
  studioConfig: StudioCustomization,
  personalizedGuest?: PersonalizedGuestInfo | null,
  mode: "demo" | "preview" | "live" = "live"
): Adapted3DWorldData {
  const coupleTitle = `${data.partner1FullName} & ${data.partner2FullName}`;
  const shortInitials = getInitials(data.partner1FullName, data.partner2FullName);
  const exp3d: Experience3DStudioConfig = {
    ...DEFAULT_EXPERIENCE_3D_CONFIG,
    ...(studioConfig.experience3d ?? {}),
  };

  const akadDateFmt = formatDateIndonesian(data.akadDate);
  const receptionDateFmt = formatDateIndonesian(data.receptionDate);
  const events: EventDetail3D[] = [
    {
      key: "akad",
      title: data.akadTitle || "Akad Nikah",
      dateFormatted: akadDateFmt || "Tanggal segera dikonfirmasi",
      timeText: data.akadTime || "08:00 WIB - Selesai",
      venue: data.akadVenue || "Aula Utama",
      address: data.akadAddress || "",
    },
    {
      key: "reception",
      title: data.receptionTitle || "Resepsi Pernikahan",
      dateFormatted: receptionDateFmt || akadDateFmt || "Tanggal segera dikonfirmasi",
      timeText: data.receptionTime || "11:00 - 14:00 WIB",
      venue: data.receptionVenue || data.akadVenue || "Ballroom Resepsi",
      address: data.receptionAddress || data.akadAddress || "",
    },
  ];

  const countdownTargetIso = data.akadDate || data.receptionDate || null;
  const countdownLabel = data.akadDate
    ? `Menuju ${data.akadTitle || "Akad Nikah"}`
    : `Menuju ${data.receptionTitle || "Resepsi"}`;

  const enabledRoomSet = new Set<MansionRoomId>(exp3d.enabledRooms ?? ALL_MANSION_ROOMS);
  enabledRoomSet.add("grand-entrance");
  enabledRoomSet.add("grand-lobby");
  enabledRoomSet.add("wedding-hall");

  if (!data.settings.showGallery) {
    enabledRoomSet.delete("couple-gallery");
  }
  if (!data.settings.showLoveStory) {
    enabledRoomSet.delete("love-story");
  }
  if (!data.settings.showRsvp && !data.settings.showGuestbook) {
    enabledRoomSet.delete("rsvp-desk");
  }
  if (!data.settings.showDigitalGift) {
    enabledRoomSet.delete("gift-corner");
  }

  const orderedRooms = (exp3d.roomOrder?.length ? exp3d.roomOrder : ALL_MANSION_ROOMS).filter((r) =>
    enabledRoomSet.has(r)
  );
  for (const r of ALL_MANSION_ROOMS) {
    if (enabledRoomSet.has(r) && !orderedRooms.includes(r)) {
      orderedRooms.push(r);
    }
  }

  const startRoom: MansionRoomId = enabledRoomSet.has(exp3d.startRoom)
    ? exp3d.startRoom
    : "grand-entrance";

  const safeMapsUrl =
    data.googleMapsUrl && isSafeExternalHttpUrl(data.googleMapsUrl)
      ? data.googleMapsUrl
      : null;

  const safeLiveStream =
    studioConfig.liveStreamUrl && isSafeExternalHttpUrl(studioConfig.liveStreamUrl)
      ? {
          url: studioConfig.liveStreamUrl,
          title: studioConfig.liveStreamTitle || "Siaran Langsung Pernikahan",
          time: studioConfig.liveStreamTime || "",
        }
      : null;

  const submitRsvp = async (payload: RsvpSubmissionPayload3D): Promise<RsvpWishItem3D> => {
    const cleanName = payload.guestName.trim();
    if (!cleanName || cleanName.length < 2) {
      throw new Error("Nama lengkap minimal 2 karakter.");
    }

    if (mode !== "live") {
      return {
        id: `${mode}-rsvp-${Date.now()}`,
        guestName: cleanName,
        status: payload.status,
        message: payload.message?.trim() || null,
        submittedAt: new Date().toISOString(),
      };
    }

    const res = await fetch(`/api/public/invitations/${encodeURIComponent(data.slug)}/rsvp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guestToken: personalizedGuest?.token,
        guestName: cleanName,
        phone: payload.phone?.trim() || undefined,
        status: payload.status,
        attendingCount: Math.min(15, Math.max(1, Math.round(payload.attendingCount || 1))),
        message: payload.message?.trim() || undefined,
      }),
    });

    const json = (await res.json()) as { rsvp?: RsvpWishItem3D; error?: string };
    if (!res.ok || !json.rsvp) {
      throw new Error(json.error || "Gagal menyimpan RSVP.");
    }
    return json.rsvp;
  };

  return {
    slug: data.slug,
    mode,
    coupleTitle,
    shortInitials,
    headline: data.headline || "The Wedding Of",
    openingHeadline: exp3d.openingHeadline || DEFAULT_EXPERIENCE_3D_CONFIG.openingHeadline,
    greetingPrefix: studioConfig.guestGreetingPrefix || "Kepada Yth. Bapak/Ibu/Saudara/i",
    greetingTitle: studioConfig.greetingTitle,
    greetingBody: studioConfig.greetingBody,
    partner1: {
      fullName: data.partner1FullName,
      parents: data.partner1Parents,
      photoUrl: data.partner1PhotoUrl,
    },
    partner2: {
      fullName: data.partner2FullName,
      parents: data.partner2Parents,
      photoUrl: data.partner2PhotoUrl,
    },
    coverImageUrl: data.coverImageUrl,
    primaryColor: data.settings.primaryColor || "#B68D40",
    secondaryColor: studioConfig.secondaryColor || "#DFC99B",
    backgroundColor: data.settings.backgroundColor || "#FAF6EE",
    textColor: studioConfig.textColor || "#231F1A",
    fontHeading: data.settings.fontHeading || "Playfair Display",
    fontBody: data.settings.fontBody || "Plus Jakarta Sans",
    storyChapters: buildStoryChapters(data.loveStory, coupleTitle, akadDateFmt || receptionDateFmt),
    galleryFrames: buildGalleryFrames(data),
    events,
    countdownTargetIso,
    countdownLabel,
    googleMapsUrl: safeMapsUrl,
    liveStream: safeLiveStream,
    gift: {
      enabled: data.settings.showDigitalGift,
      bankName: data.bankName,
      bankAccountNo: data.bankAccountNo,
      bankAccountName: data.bankAccountName,
      qrisImageUrl: data.qrisImageUrl,
      shippingAddress: exp3d.giftShippingAddress || null,
    },
    music: {
      enabled: data.settings.enableMusic && Boolean(data.musicUrl),
      url: data.musicUrl,
      title: data.musicTitle ?? null,
      volume: studioConfig.musicVolume ?? 0.65,
      loop: studioConfig.musicLoop ?? true,
      autoplayAfterOpen: studioConfig.musicAutoplayAfterOpen ?? true,
      startSeconds: studioConfig.musicStartSeconds ?? 0,
    },
    personalizedGuest: personalizedGuest ?? null,
    initialWishes: data.wishes,
    showRsvp: data.settings.showRsvp,
    showGuestbook: data.settings.showGuestbook,
    showCountdown: data.settings.showCountdown,
    experience3d: exp3d,
    activeRooms: orderedRooms,
    orderedRooms,
    startRoom,
    submitRsvp,
  };
}
