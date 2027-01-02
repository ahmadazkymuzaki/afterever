import { EVERAFTER_MUSIC_LIBRARY } from "./templates-registry";
import {
  resolveTemplateDemoMedia,
  type TemplateDemoMap,
} from "./template-demo-types";
import type {
  InvitationRenderData,
  PersonalizedGuestInfo,
  StudioCustomization,
  TemplateDefinition,
} from "./types";

/**
 * Showcase fixture for `/demo/[code]` and gallery previews.
 * All demo photos resolve exclusively from Super Admin (`TemplateDemoConfig`)
 * with clean SVG placeholders when unconfigured — zero `/public/demo/*` assets used.
 */
export function getDemoInvitationData(
  template: TemplateDefinition,
  demoMap?: TemplateDemoMap | null
): {
  data: InvitationRenderData;
  studioConfig: StudioCustomization;
  personalizedGuest: PersonalizedGuestInfo;
} {
  const futureDate = new Date(Date.now() + 58 * 24 * 60 * 60 * 1000);
  const receptionDate = new Date(futureDate.getTime() + 3 * 60 * 60 * 1000);

  const track =
    EVERAFTER_MUSIC_LIBRARY.find((t) => t.url === template.defaultMusicTrackId) ??
    EVERAFTER_MUSIC_LIBRARY[0]!;

  const resolvedMedia = resolveTemplateDemoMedia(template, demoMap);

  const isIslamic =
    template.categoryId === "islamic-wedding" ||
    template.categoryId === "islamic-luxury-spiritual";
  const isTraditional =
    template.categoryId === "traditional-indonesia" ||
    template.categoryId === "indonesian-heritage-premium";
  const isEditorial =
    template.categoryId === "minimalist-editorial" ||
    template.categoryId === "cinematic-artistic" ||
    template.categoryId === "modern-editorial-fashion" ||
    template.categoryId === "romantic-cinematic";
  const isNature =
    template.categoryId === "nature-destination" ||
    template.categoryId === "destination-nature-luxury" ||
    template.categoryId === "adventure-nature";

  const isMagazine = template.renderEngine === "majalah-sah";
  const isEleganGrey = template.renderEngine === "elegan-grey";

  const headline = isEleganGrey
    ? "The Wedding Of"
    : isIslamic
      ? "Walimatul 'Urs"
      : isMagazine
        ? "Pernikahan tahun ini"
        : isTraditional
          ? "Pawiwahan Agung"
          : template.categoryId === "adventure-nature"
            ? "A Journey Begins"
            : isEditorial
              ? "A Celebration of Love"
              : "The Wedding Of";

  const greetingTitle = isEleganGrey
    ? "OUR WEDDING"
    : isIslamic
      ? "Assalamu'alaikum Warahmatullahi Wabarakatuh"
      : isMagazine
        ? "Surat dari mempelai"
        : isTraditional
          ? "Rahayu Sagung Dumadi — Salam Sejahtera"
          : template.categoryId === "adventure-nature" && template.destinationMeta
            ? `${template.name} — ${template.destinationMeta.region}`
            : "With Joyful Hearts, We Invite You";

  const greetingBody = isEleganGrey
    ? "Atas Rahmat Tuhan Yang Maha Esa, kami bermaksud mengundang Anda di acara Kami. Merupakan suatu kehormatan dan kebahagiaan bagi kami sekeluarga, apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu pada"
    : isIslamic
      ? "Maha Suci Allah yang telah menciptakan makhluk-Nya berpasang-pasangan. Dengan memohon rahmat dan ridho-Nya, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara akad & resepsi pernikahan putra-putri kami."
      : template.destinationMeta?.narrativeQuote
        ? `${template.destinationMeta.narrativeQuote} Dengan penuh rasa syukur, kami mengundang Bapak/Ibu/Sahabat terkasih untuk menjadi saksi hari bahagia pernikahan kami.`
        : isNature
          ? "Di bawah langit terbuka penuh ketenangan, kami mengundang sahabat dan keluarga terkasih untuk merayakan babak baru kehidupan bersama kami."
          : "Dengan segala kerendahan hati dan ungkapan syukur kepada Tuhan Yang Maha Esa, kami mengundang Bapak/Ibu/Saudara/i untuk berkenan hadir dan memberikan doa restu pada hari bahagia pernikahan kami.";

  const partner1FullName = isEleganGrey
    ? "Tobias Justin"
    : isTraditional
      ? "Raden Bagus Aditya"
      : "Rayhan Pratama";
  const partner2FullName = isEleganGrey
    ? "Sisca Chol"
    : isTraditional
      ? "Sekar Ayu Kinanti"
      : "Clarissa Adeline";

  const venueName = isEleganGrey
    ? "Garuda Wisnu Kencana Cultural Park"
    : template.destinationMeta?.venueSuggestion
      ? template.destinationMeta.venueSuggestion
      : isTraditional
        ? "Pendopo Ageng Sasono Utomo, Yogyakarta"
        : isNature
          ? "The Glass Conservatory Resort, Ubud Bali"
          : isIslamic
            ? "Masjid Agung Al-Azhar & Ballroom Nusantara, Jakarta"
            : "Plataran Dharmawangsa Glass House, Jakarta Selatan";

  const loveStory = isEleganGrey
    ? [
        "Pertemuan Di Kereta Api — Pertemuan tak terduga di sebuah kereta api membawa kami dalam sebuah cerita cinta perjalanan yang tak terlupakan. Berawal dari sapaan hangat yang berkembang menjadi percakapan penuh makna sepanjang perjalanan.",
        "Lanjut Ke Pelaminan — Setelah itu, kami terus berhubungan dan memulai sebuah hubungan yang manis. Mengunjungi tempat-tempat indah dan menikmati setiap momen bersama hingga akhirnya memantapkan langkah menuju pelaminan.",
      ].join("\n\n")
    : template.categoryId === "adventure-nature"
      ? [
          `Awal Perjalanan (2021) — Berawal dari kecintaan yang sama terhadap ketenangan alam dan fotografi perjalanan, obrolan sederhana berubah menjadi janji untuk berjalan beriringan.`,
          `Menyusuri Jejak Alam (2023) — Dari fajar di punggungan gunung hingga senja di pesisir timur, kami belajar bahwa rumah sejati bukan sekadar tempat, melainkan seseorang yang menemani.`,
          `Ikrar Di Bawah Langit Terbuka (2025) — Di hadapan kedua keluarga besar, niat suci dipersatukan dalam balutan doa restu serta keteduhan hati.`,
          `Babak Baru Dimulai — Kini kami mengundang orang-orang terkasih untuk merayakan permulaan perjalanan hidup bersama di ${venueName}.`,
        ].join("\n\n")
      : [
          "Pertemuan Pertama (2021) — Berawal dari sebuah proyek kolaborasi desain di Jakarta, perbincangan singkat tentang seni dan musik berkembang menjadi persahabatan yang hangat.",
          "Menemukan Rumah (2023) — Di tengah perjalanan ke Yogyakarta saat senja turun, kami menyadari bahwa ketenangan terbesar selalu hadir saat melangkah bersama.",
          "Lamaran Keluarga (2025) — Di hadapan kedua keluarga besar, niat suci dipersatukan dalam balutan doa restu serta harapan indah menuju pelaminan.",
          "Menuju Hari Bahagia — Kini, setiap persiapan kami rangkum dengan cinta untuk merayakan hari bersejarah bersama orang-orang terkasih.",
        ].join("\n\n");

  const data: InvitationRenderData = {
    slug: `demo-${template.code}`,
    templateCode: template.code,
    headline,
    partner1FullName,
    partner1Parents: isEleganGrey
      ? "Putra dari Pasangan Ayah Justin & Ibu Justin — Beralamat di Jakarta"
      : "Putra Pertama dari Bpk. Hendra Kusuma & Ibu Ratna Dewi",
    partner1PhotoUrl: resolvedMedia.partner1PhotoUrl,
    partner2FullName,
    partner2Parents: isEleganGrey
      ? "Putri dari Pasangan Ayah Sisca & Ibu Sisca — Beralamat di Jakarta"
      : "Putri Kedua dari Bpk. Surya Dharma & Ibu Lestari Widya",
    partner2PhotoUrl: resolvedMedia.partner2PhotoUrl,
    coverImageUrl: isMagazine
      ? resolvedMedia.partner2PhotoUrl
      : resolvedMedia.coverImageUrl,
    akadTitle: isEleganGrey
      ? "Akad Pernikahan"
      : isIslamic
        ? "Akad Nikah"
        : template.categoryId === "nature-destination"
          ? "Pemberkatan & Vows"
          : "Akad Nikah & Pemberkatan",
    akadDate: futureDate.toISOString(),
    akadTime: isEleganGrey ? "Pukul 08:00 WIB - 10:00 WIB" : "08:30 - 10:30 WIB",
    akadVenue: venueName,
    akadAddress: isEleganGrey
      ? "Jalan Gunung Batur No. 78, Denpasar, Bali"
      : template.renderEngine === "wayang-kelir"
        ? "Kota Yogyakarta, Daerah Istimewa Yogyakarta"
        : "Jl. Dharmawangsa Raya No. 24, Kebayoran Baru, Jakarta Selatan",
    receptionTitle: isTraditional ? "Resepsi & Kirab Adat" : "Resepsi Pernikahan",
    receptionDate: receptionDate.toISOString(),
    receptionTime: isEleganGrey ? "Pukul 11:00 WIB - Selesai" : "11:30 - 15:00 WIB",
    receptionVenue: isEleganGrey ? "Kediaman Mempelai, Jakarta" : venueName,
    receptionAddress: isEleganGrey
      ? "Rumah Justin di Jakarta"
      : "Paviliun Taman Utama, Lantai 1 — Akses Valet Tersedia",
    googleMapsUrl:
      template.renderEngine === "wayang-kelir"
        ? "https://maps.google.com/?q=Kota+Yogyakarta"
        : isEleganGrey
          ? "https://maps.google.com/?q=Garuda+Wisnu+Kencana+Cultural+Park"
          : "https://maps.google.com/?q=-6.2567,106.8019",
    loveStory,
    musicUrl: track.url,
    musicTitle: track.title,
    bankName: isEleganGrey ? "BCA" : "Bank Mandiri (DEMO)",
    bankAccountNo: isEleganGrey ? "12345678" : "1234-5678-9012 (Contoh)",
    bankAccountName: isEleganGrey
      ? "Sisca Chol"
      : `${partner1FullName} & ${partner2FullName}`,
    qrisImageUrl: resolvedMedia.qrisImageUrl,
    story1PhotoUrl: resolvedMedia.story1PhotoUrl,
    story2PhotoUrl: resolvedMedia.story2PhotoUrl,
    closingMessage: isEleganGrey
      ? "Besar harapan kami jika Bapak/Ibu/Sahabat/Sdr/i berkenan hadir pada acara ini. Atas perhatiannya Terima kasih."
      : "Kehadiran dan doa restu Bapak/Ibu/Saudara/i merupakan kado terindah bagi perjalanan hidup baru kami. Terima kasih telah menjadi bagian dari cerita bahagia ini.",
    media: resolvedMedia.gallery,
    settings: {
      primaryColor: template.palette.primary,
      backgroundColor: template.palette.background,
      fontHeading: template.typography.headingFont,
      fontBody: template.typography.bodyFont,
      showCountdown: true,
      showGallery: true,
      showLoveStory: true,
      showDigitalGift: true,
      showRsvp: true,
      showGuestbook: true,
      enableMusic: true,
    },
    wishes: [
      {
        id: "wish-1",
        guestName: "Raka Mahendra & Keluarga",
        status: "ATTENDING",
        message:
          "Selamat menempuh hidup baru! Semoga pernikahan kalian senantiasa dipenuhi keberkahan, ketenangan, dan kebahagiaan selamanya.",
        submittedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      },
      {
        id: "wish-2",
        guestName: "Dr. Melati Wijaya",
        status: "ATTENDING",
        message:
          "Undangan digitalnya sangat indah & interaktif! InsyaAllah kami hadir sekeluarga tepat waktu.",
        submittedAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
      },
      {
        id: "wish-3",
        guestName: "Tim Studio Arsitektur",
        status: "ATTENDING",
        message:
          "Bahagia selalu untuk kalian berdua! Sampai bertemu di acara resepsi akhir pekan ini.",
        submittedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
      },
      {
        id: "wish-4",
        guestName: "Nadine Larasati",
        status: "NOT_ATTENDING",
        message:
          "Mohon maaf belum bisa hadir langsung dari luar kota, namun doa terbaik selalu menyertai langkah baru kalian.",
        submittedAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
      },
    ],
  };

  const studioConfig: StudioCustomization = {
    backdrops: {},
    smoothScroll: true,
    cursorGlow: true,
    motionIntensity: "balanced",
    secondaryColor: template.palette.secondary,
    textColor: template.palette.text,
    buttonColor: template.palette.buttonBg,
    overlayOpacity: template.isDark ? 0.56 : 0.36,
    openingStyle: template.openingType,
    decorationStyle: "balanced",
    shadowIntensity: "balanced",
    guestGreetingPrefix: isEleganGrey ? "Kepada" : "Kepada Yth. Bapak/Ibu/Saudara/i",
    greetingTitle,
    greetingBody,
    liveStreamUrl: "https://www.youtube.com/embed/qTDkGSIQ7_s",
    liveStreamTitle: "Siaran Langsung Prosesi Pernikahan (Demo)",
    liveStreamTime: "Mulai 08:30 WIB — Live HD",
    musicVolume: 0.65,
    musicMode: "library",
    quranVerseId: isIslamic || isEleganGrey ? "ar-rum-21" : undefined,
    musicAutoplayAfterOpen: true,
    musicStartSeconds: 0,
    musicLoop: true,
    musicRightsConfirmed: true,
    sectionTransition: template.sectionTransition || "fade-up",
    heroAlignment: template.heroVariant === "split-editorial" ? "left" : "center",
    enableInteractive: template.interactiveMode !== "none",
    enableParallax: true,
    reducedMotion: "system",
    sectionOrder: [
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
    ],
    experience3d: {
      enabled: true,
      worldId: "royal-wedding-mansion",
      defaultQuality: "auto",
      openingHeadline: "Welcome to Our Royal Wedding Mansion",
      decorPreset: "champagne-royale",
      giftShippingAddress: "Suite 8A, The Hermitage Residence, Menteng, Jakarta Pusat 10310",
      enabledRooms: [
        "grand-entrance",
        "grand-lobby",
        "couple-gallery",
        "love-story",
        "wedding-hall",
        "garden-area",
        "rsvp-desk",
        "gift-corner",
      ],
      roomOrder: [
        "grand-entrance",
        "grand-lobby",
        "couple-gallery",
        "love-story",
        "wedding-hall",
        "garden-area",
        "rsvp-desk",
        "gift-corner",
      ],
      startRoom: "grand-entrance",
      walkSpeedMultiplier: 1,
      lookSensitivity: 1,
      showControlHints: true,
      enableAmbientAnimations: true,
    },
  };

  const personalizedGuest: PersonalizedGuestInfo = {
    name: isEleganGrey ? "Bapak Budi" : "Bapak/Ibu Tamu Kehormatan",
    token: "DEMO-GUEST-VIP",
  };

  return { data, studioConfig, personalizedGuest };
}
