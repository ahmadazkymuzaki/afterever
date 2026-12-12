import type { QuranVerseId } from "./types";

export type MusicMoodFilter =
  | "Romantic"
  | "Acoustic"
  | "Instrumental"
  | "Soft"
  | "Islamic"
  | "Murotal"
  | "Ambient Nature";

export interface EverAfterOriginalTrack {
  id: string;
  url: string;
  title: string;
  composer: string;
  mood: string;
  filterTags: MusicMoodFilter[];
  durationLabel: string;
  licenseStatus: "ROYALTY_FREE_ORIGINAL";
  licenseNote: string;
}

export interface RomanticInspirationSong {
  id: string;
  title: string;
  artist: string;
  durationLabel: string;
  mood: string;
  filterTags: MusicMoodFilter[];
  licenseStatus: "INSPIRATION_ONLY";
  licenseNote: string;
  canSelectAudio: false;
  officialSpotifyUrl: string;
  officialYouTubeMusicUrl: string;
}

export interface QuranRecitationVerse {
  id: QuranVerseId;
  surahName: string;
  ayahNumber: number;
  title: string;
  arabicText: string;
  indonesianTranslation: string;
  contextNote: string;
  qariName: string;
  durationLabel: string;
  audioUrl: string;
  sourceName: string;
  licenseNote: string;
  defaultLoop: false;
  filterTags: MusicMoodFilter[];
}

export const EVERAFTER_ORIGINAL_TRACKS: EverAfterOriginalTrack[] = [
  {
    id: "eternal-vow",
    url: "everafter-lib:eternal-vow",
    title: "Eternal Vow — Piano & Warm Strings",
    composer: "EverAfter Original Studio",
    mood: "Romantis & Klasik",
    filterTags: ["Romantic", "Instrumental", "Soft"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "garden-waltz",
    url: "everafter-lib:garden-waltz",
    title: "Garden Waltz — Spring Harp",
    composer: "EverAfter Original Studio",
    mood: "Botanical & Pastel",
    filterTags: ["Romantic", "Instrumental", "Soft"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "gamelan-serenade",
    url: "everafter-lib:gamelan-serenade",
    title: "Pelog Serenade — Nusantara Chimes",
    composer: "EverAfter Original Studio",
    mood: "Adat & Heritage",
    filterTags: ["Instrumental", "Soft"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "midnight-piano",
    url: "everafter-lib:midnight-piano",
    title: "Midnight Nocturne — Cinematic Piano",
    composer: "EverAfter Original Studio",
    mood: "Luxury & Sinematik",
    filterTags: ["Romantic", "Instrumental"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "celestial-harp",
    url: "everafter-lib:celestial-harp",
    title: "Celestial Glow — Ambient Shimmer",
    composer: "EverAfter Original Studio",
    mood: "Modern & Futuristik",
    filterTags: ["Instrumental", "Soft"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "acoustic-breeze",
    url: "everafter-lib:acoustic-breeze",
    title: "Coastal Morning — Acoustic Chords",
    composer: "EverAfter Original Studio",
    mood: "Rustic & Destinasi",
    filterTags: ["Acoustic", "Romantic"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "soft-strings",
    url: "everafter-lib:soft-strings",
    title: "Everlasting Grace — Soft Chamber Strings",
    composer: "EverAfter Original Studio",
    mood: "Sakral, Lembut & Elegan",
    filterTags: ["Romantic", "Instrumental", "Soft"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "islamic-nasheed-pad",
    url: "everafter-lib:islamic-nasheed-pad",
    title: "Noor Harmony — Soft Contemplative Chimes",
    composer: "EverAfter Original Studio",
    mood: "Islami & Teduh",
    filterTags: ["Islamic", "Instrumental", "Soft"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "alpine-dawn",
    url: "everafter-lib:alpine-dawn",
    title: "Alpine Dawn — Misty Mountain Breeze & Soft Piano",
    composer: "EverAfter Original Studio",
    mood: "Alam Pegunungan & Sunrise",
    filterTags: ["Ambient Nature", "Instrumental", "Soft", "Romantic"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
  {
    id: "rainforest-canopy",
    url: "everafter-lib:rainforest-canopy",
    title: "Rainforest Canopy — Warm Acoustic & Forest Air",
    composer: "EverAfter Original Studio",
    mood: "Hutan Tropis & Danau Tenang",
    filterTags: ["Ambient Nature", "Acoustic", "Romantic"],
    durationLabel: "Loop Lembut",
    licenseStatus: "ROYALTY_FREE_ORIGINAL",
    licenseNote: "Lisensi Royalty-Free EverAfter Original (Aman untuk Undangan Publik)",
  },
];

/**
 * 15 Lagu Romantis Indonesia — Daftar Inspirasi & Referensi Resmi.
 * Penting: Aplikasi tidak menyertakan/mendistribusikan file MP3 komersial tanpa lisensi resmi.
 * Pengguna dapat membuka tautan platform resmi atau mengunggah file audio berizin sendiri.
 */
export const ROMANTIC_INDONESIAN_INSPIRATION: RomanticInspirationSong[] = [
  {
    id: "id-teman-hidup",
    title: "Teman Hidup",
    artist: "Tulus",
    durationLabel: "03:52",
    mood: "Hangat & Tulus",
    filterTags: ["Romantic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Teman%20Hidup%20Tulus",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Teman+Hidup+Tulus",
  },
  {
    id: "id-akad",
    title: "Akad",
    artist: "Payung Teduh",
    durationLabel: "04:20",
    mood: "Romantis & Sakral",
    filterTags: ["Romantic", "Acoustic"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Akad%20Payung%20Teduh",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Akad+Payung+Teduh",
  },
  {
    id: "id-janji-suci",
    title: "Janji Suci",
    artist: "Yovie & Nuno",
    durationLabel: "03:32",
    mood: "Klasik Pernikahan",
    filterTags: ["Romantic"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Janji%20Suci%20Yovie%20Nuno",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Janji+Suci+Yovie+Nuno",
  },
  {
    id: "id-menikahimu",
    title: "Menikahimu",
    artist: "Kahitna",
    durationLabel: "04:08",
    mood: "Elegan & Bahagia",
    filterTags: ["Romantic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Menikahimu%20Kahitna",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Menikahimu+Kahitna",
  },
  {
    id: "id-sempurna",
    title: "Sempurna",
    artist: "Andra and The Backbone",
    durationLabel: "04:26",
    mood: "Akustik Timeless",
    filterTags: ["Romantic", "Acoustic"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Sempurna%20Andra%20and%20The%20Backbone",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Sempurna+Andra+and+The+Backbone",
  },
  {
    id: "id-cinta-luar-biasa",
    title: "Cinta Luar Biasa",
    artist: "Andmesh",
    durationLabel: "04:15",
    mood: "Emosional & Lembut",
    filterTags: ["Romantic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Cinta%20Luar%20Biasa%20Andmesh",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Cinta+Luar+Biasa+Andmesh",
  },
  {
    id: "id-bertaut",
    title: "Bertaut",
    artist: "Nadin Amizah",
    durationLabel: "05:15",
    mood: "Puitis & Syahdu",
    filterTags: ["Acoustic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Bertaut%20Nadin%20Amizah",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Bertaut+Nadin+Amizah",
  },
  {
    id: "id-melukis-senja",
    title: "Melukis Senja",
    artist: "Budi Doremi",
    durationLabel: "03:41",
    mood: "Akustik Senja",
    filterTags: ["Romantic", "Acoustic"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Melukis%20Senja%20Budi%20Doremi",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Melukis+Senja+Budi+Doremi",
  },
  {
    id: "id-kisah-romantis",
    title: "Kisah Romantis",
    artist: "Glenn Fredly",
    durationLabel: "04:10",
    mood: "Soulful & Klasik",
    filterTags: ["Romantic"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Kisah%20Romantis%20Glenn%20Fredly",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Kisah+Romantis+Glenn+Fredly",
  },
  {
    id: "id-untuk-perempuan",
    title: "Untuk Perempuan yang Sedang Dalam Pelukan",
    artist: "Payung Teduh",
    durationLabel: "04:42",
    mood: "Akustik Tenang",
    filterTags: ["Acoustic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl:
      "https://open.spotify.com/search/Untuk%20Perempuan%20yang%20Sedang%20Dalam%20Pelukan",
    officialYouTubeMusicUrl:
      "https://music.youtube.com/search?q=Untuk+Perempuan+yang+Sedang+Dalam+Pelukan+Payung+Teduh",
  },
  {
    id: "id-cinta-dan-rahasia",
    title: "Cinta dan Rahasia",
    artist: "Yura Yunita",
    durationLabel: "04:22",
    mood: "Soft Piano & Duet",
    filterTags: ["Romantic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Cinta%20dan%20Rahasia%20Yura%20Yunita",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Cinta+dan+Rahasia+Yura+Yunita",
  },
  {
    id: "id-sampai-jadi-debu",
    title: "Sampai Jadi Debu",
    artist: "Banda Neira",
    durationLabel: "04:10",
    mood: "Akustik Intimate",
    filterTags: ["Acoustic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Sampai%20Jadi%20Debu%20Banda%20Neira",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Sampai+Jadi+Debu+Banda+Neira",
  },
  {
    id: "id-penjaga-hati",
    title: "Penjaga Hati",
    artist: "Nadhif Basalamah",
    durationLabel: "04:20",
    mood: "Romantis Modern",
    filterTags: ["Romantic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Penjaga%20Hati%20Nadhif%20Basalamah",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Penjaga+Hati+Nadhif+Basalamah",
  },
  {
    id: "id-bawa-dia-kembali",
    title: "Bawa Dia Kembali",
    artist: "Mahalini",
    durationLabel: "03:46",
    mood: "Pop Balada",
    filterTags: ["Romantic"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Bawa%20Dia%20Kembali%20Mahalini",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Bawa+Dia+Kembali+Mahalini",
  },
  {
    id: "id-satu-bulan",
    title: "Satu Bulan",
    artist: "Bernadya",
    durationLabel: "03:20",
    mood: "Soft Indie Acoustic",
    filterTags: ["Acoustic", "Soft"],
    licenseStatus: "INSPIRATION_ONLY",
    licenseNote: "Inspirasi Kurasi — Hak cipta milik label/artis; unggah file berizin di tab Upload Musik.",
    canSelectAudio: false,
    officialSpotifyUrl: "https://open.spotify.com/search/Satu%20Bulan%20Bernadya",
    officialYouTubeMusicUrl: "https://music.youtube.com/search?q=Satu+Bulan+Bernadya",
  },
];

/**
 * 5 Pilihan Murotal & Ayat Pernikahan Al-Qur'an.
 * Audio utuh per ayat (tanpa pemotongan makna) dari arsip terbuka EveryAyah (Mishary Rashid Alafasy).
 * Tidak digabung musik instrumental dan default non-looping demi adab pembacaan Al-Qur'an.
 */
export const QURAN_RECITATION_VERSES: QuranRecitationVerse[] = [
  {
    id: "ar-rum-21",
    surahName: "QS. Ar-Rum",
    ayahNumber: 21,
    title: "QS. Ar-Rum Ayat 21 — Sakinah, Mawaddah & Rahmah",
    arabicText:
      "وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً ۚ إِنَّ فِي ذَٰلِكَ لَآيَاتٍ لِّقَوْمٍ يَتَفَكَّرُونَ",
    indonesianTranslation:
      "Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang. Sungguh, pada yang demikian itu benar-benar terdapat tanda-tanda (kebesaran Allah) bagi kaum yang berpikir.",
    contextNote: "Ayat utama tentang ketenteraman (sakinah), cinta (mawaddah), dan kasih sayang dalam pernikahan.",
    qariName: "Syaikh Mishary Rashid Alafasy",
    durationLabel: "00:34",
    audioUrl: "https://everyayah.com/data/Alafasy_128kbps/030021.mp3",
    sourceName: "EveryAyah Open Quran Audio Archive",
    licenseNote: "Tilawah ayat utuh (non-komersial/terbuka), diputar terpisah tanpa instrumen & tanpa looping otomatis.",
    defaultLoop: false,
    filterTags: ["Islamic", "Murotal"],
  },
  {
    id: "an-nisa-1",
    surahName: "QS. An-Nisa",
    ayahNumber: 1,
    title: "QS. An-Nisa Ayat 1 — Asal Penciptaan & Ikatan Keluarga",
    arabicText:
      "يَا أَيُّهَا النَّاسُ اتَّقُوا رَبَّكُمُ الَّذِي خَلَقَكُم مِّن نَّفْسٍ وَاحِدَةٍ وَخَلَقَ مِنْهَا زَوْجَهَا وَبَثَّ مِنْهُمَا رِجَالًا كَثِيرًا وَنِسَاءً ۚ وَاتَّقُوا اللَّهَ الَّذِي تَسَاءَلُونَ بِهِ وَالْأَرْحَامَ ۚ إِنَّ اللَّهَ كَانَ عَلَيْكُمْ رَقِيبًا",
    indonesianTranslation:
      "Wahai manusia! Bertakwalah kepada Tuhanmu yang telah menciptakan kamu dari diri yang satu, dan darinya Allah menciptakan pasangannya; dan dari keduanya Allah memperkembangbiakkan laki-laki dan perempuan yang banyak. Bertakwalah kepada Allah yang dengan nama-Nya kamu saling meminta, dan peliharalah hubungan kekeluargaan. Sesungguhnya Allah selalu menjaga dan mengawasimu.",
    contextNote: "Mengingatkan ketakwaan serta pentingnya menjaga tali silaturahmi dua keluarga besar.",
    qariName: "Syaikh Mishary Rashid Alafasy",
    durationLabel: "00:46",
    audioUrl: "https://everyayah.com/data/Alafasy_128kbps/004001.mp3",
    sourceName: "EveryAyah Open Quran Audio Archive",
    licenseNote: "Tilawah ayat utuh (non-komersial/terbuka), diputar terpisah tanpa instrumen & tanpa looping otomatis.",
    defaultLoop: false,
    filterTags: ["Islamic", "Murotal"],
  },
  {
    id: "al-furqan-74",
    surahName: "QS. Al-Furqan",
    ayahNumber: 74,
    title: "QS. Al-Furqan Ayat 74 — Doa Pasangan & Keturunan Qurrata A'yun",
    arabicText:
      "وَالَّذِينَ يَقُولُونَ رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا",
    indonesianTranslation:
      "Dan orang-orang yang berkata, 'Ya Tuhan kami, anugerahkanlah kepada kami pasangan kami dan keturunan kami sebagai penyenang hati (kami), dan jadikanlah kami pemimpin bagi orang-orang yang bertakwa.'",
    contextNote: "Doa memohon keluarga yang menjadi penyejuk mata dan teladan kebaikan.",
    qariName: "Syaikh Mishary Rashid Alafasy",
    durationLabel: "00:26",
    audioUrl: "https://everyayah.com/data/Alafasy_128kbps/025074.mp3",
    sourceName: "EveryAyah Open Quran Audio Archive",
    licenseNote: "Tilawah ayat utuh (non-komersial/terbuka), diputar terpisah tanpa instrumen & tanpa looping otomatis.",
    defaultLoop: false,
    filterTags: ["Islamic", "Murotal"],
  },
  {
    id: "an-nahl-72",
    surahName: "QS. An-Nahl",
    ayahNumber: 72,
    title: "QS. An-Nahl Ayat 72 — Nikmat Pasangan & Rezeki Keluarga",
    arabicText:
      "وَاللَّهُ جَعَلَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا وَجَعَلَ لَكُم مِّنْ أَزْوَاجِكُم بَنِينَ وَحَفَدَةً وَرَزَقَكُم مِّنَ الطَّيِّبَاتِ ۚ أَفَبِالْبَاطِلِ يُؤْمِنُونَ وَبِنِعْمَتِ اللَّهِ هُمْ يَكْفُرُونَ",
    indonesianTranslation:
      "Dan Allah menjadikan bagimu pasangan (suami atau istri) dari jenismu sendiri dan menjadikan anak dan cucu bagimu dari pasanganmu, serta memberimu rezeki dari yang baik. Mengapa mereka beriman kepada yang batil dan mengingkari nikmat Allah?",
    contextNote: "Syukur atas nikmat pernikahan, keturunan, dan rezeki yang baik dan halal.",
    qariName: "Syaikh Mishary Rashid Alafasy",
    durationLabel: "00:38",
    audioUrl: "https://everyayah.com/data/Alafasy_128kbps/016072.mp3",
    sourceName: "EveryAyah Open Quran Audio Archive",
    licenseNote: "Tilawah ayat utuh (non-komersial/terbuka), diputar terpisah tanpa instrumen & tanpa looping otomatis.",
    defaultLoop: false,
    filterTags: ["Islamic", "Murotal"],
  },
  {
    id: "al-baqarah-187",
    surahName: "QS. Al-Baqarah",
    ayahNumber: 187,
    title: "QS. Al-Baqarah Ayat 187 — Pasangan Sebagai Pakaian & Pelindung",
    arabicText: "هُنَّ لِبَاسٌ لَّكُمْ وَأَنتُمْ لِبَاسٌ لَّهُنَّ",
    indonesianTranslation:
      "Mereka (para istri) adalah pakaian bagimu, dan kamu adalah pakaian bagi mereka (saling menjaga kehormatan dan menenteramkan).",
    contextNote: "Makna indah saling menjaga, menutupi kekurangan, dan melindungi antara suami dan istri.",
    qariName: "Syaikh Mishary Rashid Alafasy",
    durationLabel: "01:02",
    audioUrl: "https://everyayah.com/data/Alafasy_128kbps/002187.mp3",
    sourceName: "EveryAyah Open Quran Audio Archive",
    licenseNote: "Tilawah ayat utuh (non-komersial/terbuka), diputar terpisah tanpa instrumen & tanpa looping otomatis.",
    defaultLoop: false,
    filterTags: ["Islamic", "Murotal"],
  },
];

const VALID_QURAN_URLS = new Set(QURAN_RECITATION_VERSES.map((v) => v.audioUrl));

export function isValidQuranAudioUrl(url?: string | null): boolean {
  if (!url) return false;
  return VALID_QURAN_URLS.has(url.trim());
}

export function getQuranVerseById(id?: QuranVerseId | null): QuranRecitationVerse | undefined {
  if (!id) return undefined;
  return QURAN_RECITATION_VERSES.find((v) => v.id === id);
}

export function getQuranVerseByUrl(url?: string | null): QuranRecitationVerse | undefined {
  if (!url) return undefined;
  return QURAN_RECITATION_VERSES.find((v) => v.audioUrl === url.trim());
}
