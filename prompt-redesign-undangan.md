# PROMPT: Redesign visual dan motion 121 template undangan EverAfter

Kamu adalah art director sekaligus creative developer. Kerjakan redesign ini di codebase EverAfter (Next.js, Tailwind). Baca dulu kode renderer template, konfigurasi tema, komponen pembuka, dan halaman `/demo/[code]` sebelum mengubah apa pun.

## 1. Masalah yang harus hilang

Saat ini 120 template memakai kerangka yang sama: kartu membulat di tengah, foto bulat, tombol pil, urutan bagian identik, dan animasi geser-naik yang sama. Yang berganti hanya warna dan font.

Targetnya: bila semua sampul dijejerkan dalam hitam putih tanpa nama template, setiap template tetap bisa dikenali.

## 2. Prinsip utama

Setiap template adalah **satu benda atau satu dunia**, bukan satu tema warna. Tentukan bendanya dulu (lihat bagian 9), lalu turunkan semuanya dari sana:

- **Bentuk** mengikuti benda. Tiket punya takik, koran punya kolom, prangko punya gerigi.
- **Teks antarmuka** mengikuti benda. "Buka Undangan" bisa menjadi "Check-in", "Putar film", atau "Ketuk pintu". Fungsinya harus tetap jelas.
- **Gerak** mengikuti fisika benda. Kertas melipat, kain berayun, tinta merembes, pintu punya bobot.
- **Navigasi, RSVP, hitung mundur, dan amplop hadiah** ikut berubah wujud. Jangan pakai komponen kartu bersama.

## 3. Larangan

- `rounded-xl`, `rounded-2xl`, `rounded-3xl` di dalam template. Radius bawaan **0 sampai 2px**.
- `rounded-full`, kecuali bendanya memang bundar (segel lilin, piringan hitam, koin, jam) atau kontrol musik.
- Lengkung `rounded-t-full` sebagai bingkai foto umum. Bila perlu lengkung, gambar profil arsitektur aslinya dengan `clip-path` atau SVG mask, dan hanya di template yang konsepnya bangunan.
- Kartu putih dengan bayangan lembut sebagai wadah setiap bagian.
- Ikon garis generik (lucide dan sejenisnya) sebagai ilustrasi utama.
- Efek kaca buram, gradasi ungu-biru, bola cahaya blur, dan partikel berkilau, kecuali disebut di brief template itu.
- Emoji, badge "sparkles", dan label kecil huruf kapital berjarak lebar di atas setiap judul.
- Semua teks rata tengah. Pilih perataan sesuai bendanya.
- Animasi `opacity 0 + translateY` sebagai gerak bawaan. Boleh maksimal sekali per template.
- Kelopak jatuh di template yang bukan bertema bunga.
- Meniru aset, ilustrasi, atau logo dari kompetitor maupun merek nyata. Konsep boleh sejenis; gambar dan nama harus orisinal.

## 4. Arsitektur

Pisahkan **data** dari **tampilan**:

1. Semua data undangan (nama, acara, kisah, galeri, RSVP, ucapan, hadiah, siaran, musik, nama tamu) keluar dari satu hook atau kontrak props yang sudah ada. Jangan ubah skema database, API, atau alur RSVP.
2. Setiap template punya folder sendiri: `templates/<slug>/` berisi `Opening`, `Hero`, `Sections`, `Nav`, `motion`, dan `theme`.
3. Yang boleh dipakai bersama hanya logika tanpa gaya: hitung mundur, form RSVP, salin rekening, lightbox, pemutar musik, unduh kalender, dan utilitas scroll.
4. Muat tiap template dengan dynamic import, supaya kode template lain tidak ikut terunduh.
5. Urutan bagian ditentukan oleh template. Bagian boleh digabung, misalnya acara dan hitung mundur di satu papan keberangkatan. Semua data yang diisi pengguna tetap harus tampil.
6. Template harus tetap utuh bila data kosong, nama sangat panjang, hanya ada 1 foto, atau ada 20 foto.

## 5. Aturan motion

Setiap template wajib punya tiga lapis gerak:

1. **Pembuka** (1,8 sampai 3,5 detik): satu peristiwa fisik dengan persiapan, aksi, dan sisa gerak. Bisa dilewati kapan saja.
2. **Gerak khas** (saat digulir): satu mekanisme yang hanya dimiliki template itu dan ikut bercerita.
3. **Gerak hidup** (diam): satu atau dua gerakan kecil, misalnya kain berayun atau lampu berkedip. Jangan semua bergerak.

Ketentuan teknis:

- Gunakan library animasi yang sudah terpasang. Tambahkan GSAP ScrollTrigger hanya untuk template yang butuh urutan terikat scroll. WebGL hanya untuk template yang briefnya menyebut 3D.
- Variasikan easing dan durasi sesuai bahan. Kertas cepat lalu berhenti, beludru lambat dan berat, logam memantul singkat.
- Animasikan `transform`, `opacity`, `clip-path`, dan `stroke-dashoffset`. Hindari properti yang memicu layout.
- Target 60fps di Android kelas menengah. Jeda animasi yang berada di luar layar.
- `prefers-reduced-motion`: pembuka menjadi pergantian singkat, scroll-scrub menjadi keadaan akhir yang statis.
- Jangan membajak scroll. Tamu berusia lanjut harus bisa menggulir biasa dan menemukan tanggal serta lokasi dengan cepat.

## 6. Aset visual

Kode saja tidak cukup; konsep ini hidup dari ilustrasi dan tekstur.

- Buat daftar aset per template sebelum menulis kode: nama file, ukuran, lapisan, dan transparansi.
- Bentuk geometris, motif, dan garis dibuat sebagai SVG asli. Lukisan, tekstur kertas, kain, dan bunga memakai gambar raster (WebP atau AVIF).
- Bila aset raster belum ada, **berhenti dan serahkan daftar aset beserta prompt gambarnya**. Jangan menggantinya diam-diam dengan ikon atau bentuk kotak.
- Pola prompt gambar: `[subjek] , [teknik dan alat seni], [era atau rujukan budaya], [palet 4 warna], [sudut pandang], lapisan terpisah, latar transparan, tanpa teks, tanpa gradasi digital halus, ada ketidaksempurnaan goresan tangan`.
- Setiap template mendapat foto demo sendiri: pasangan, busana, lokasi, dan gradasi warna yang cocok. Hentikan pemakaian enam gambar demo yang sama. Pakai foto berlisensi atau buatan sendiri.
- Total muatan awal maksimal sekitar 1,2 MB sebelum musik. Aset di bawah layar dimuat belakangan.

## 7. Tipografi dan warna

- Pilih font dari dunia bendanya: tiket memakai huruf sempit dan mono, koran memakai blackletter dan serif teks. Maksimal 2 keluarga ditambah 1 aksen.
- Nama pasangan diperlakukan sebagai gambar utama: ukuran, posisi, dan pemotongannya berbeda di tiap template.
- Teks isi minimal 15px, kontras minimal 4.5:1.
- Palet 4 sampai 5 warna dari bahan nyata. Hindari krem ditambah emas sebagai jalan keluar bawaan.

## 8. Ketepatan budaya

- Jangan memakai sapaan, gelar, nama, atau urutan acara Jawa di template adat lain. Saat ini template Minang, Bali, Sunda, dan Lampung masih memakainya.
- Setiap template adat punya nama demo, sapaan, busana, arsitektur, motif, dan rangkaian acara dari adatnya sendiri.
- Siger Sunda dan Siger Lampung berbeda bentuk. Jangan ditukar.
- Aksara daerah, kaligrafi Arab, dan ayat harus berupa teks yang benar dari sumber tepercaya, bukan hasil gambar AI. Tandai semuanya untuk diperiksa penutur atau ahlinya.
- Di template Islami, jangan menganimasikan ayat sampai sulit dibaca, dan jangan menaruh ayat di elemen yang diinjak, disobek, atau dilempar.

## 9. Brief 121 template

Format: **Benda** · *Buka*: pembuka · *Susun*: tata letak · *Gerak*: gerak khas · *Huruf*: arah tipografi.

### A. Luxury & Elegant

- `midnight-gold` — **Lift hotel Art Deco 1930** · *Buka*: jarum lantai bergerak, pintu kuningan bergeser · *Susun*: tiap bagian satu lantai dengan nomor besar · *Gerak*: jarum lantai mengikuti scroll · *Huruf*: Poiret One, Josefin Sans.
- `royal-burgundy` — **Kotak perhiasan beludru** · *Buka*: tutup terangkat, engsel berderit, cincin menangkap cahaya · *Susun*: sekat laci tidak sama besar · *Gerak*: laci tertarik keluar satu per satu · *Huruf*: Bodoni Moda, Cormorant.
- `champagne-pearl` — **Menara gelas sampanye** · *Buka*: cairan dituang dari atas dan memenuhi gelas · *Susun*: piramida, dari satu nama ke detail yang melebar · *Gerak*: permukaan cairan naik mengikuti scroll · *Huruf*: Italiana, Mulish.
- `black-velvet` — **Pertunjukan opera malam** · *Buka*: tirai hitam berat tersibak, satu lampu sorot mencari nama · *Susun*: hampir gelap, konten hanya di lingkar cahaya · *Gerak*: lampu sorot berpindah ke tiap bagian · *Huruf*: Playfair Display SC, Spectral.
- `imperial-classic` — **Medali dan piagam kerajaan** · *Buka*: pita piagam ditarik, dokumen terbuka memanjang · *Susun*: pasal bernomor dengan inisial besar · *Gerak*: cap timbul menekan kertas di akhir bagian · *Huruf*: Cormorant SC, EB Garamond.

### B. Minimalist & Editorial

- `ivory-editorial` — **Majalah sastra** · *Buka*: halaman sampul dibalik dari pojok · *Susun*: kolom sempit, catatan pinggir, nomor halaman · *Gerak*: teks pinggir bergerak lebih lambat dari kolom utama · *Huruf*: Newsreader, Instrument Sans.
- `modern-monochrome` — **Poster gaya Swiss** · *Buka*: blok hitam bergeser menyusun grid · *Susun*: grid 6 kolom, tanggal raksasa terpotong tepi · *Gerak*: grid menyusun ulang di tiap bagian · *Huruf*: Archivo ekstra tebal saja.
- `minimalist-paper` — **Satu lembar kertas dilipat** · *Buka*: lipatan surat tiga bagian terbuka · *Susun*: satu lembar panjang, dibagi garis lipat, tanpa kartu · *Gerak*: bayangan lipatan berubah saat melewati layar · *Huruf*: Lora, Karla.
- `contemporary-serif` — **Pameran huruf** · *Buka*: ampersand raksasa berputar dan membelah dua nama · *Susun*: huruf sebagai gambar, foto kecil · *Gerak*: ketebalan huruf variabel berubah saat digulir · *Huruf*: Fraunces variabel.
- `white-atelier` — **Meja pola penjahit** · *Buka*: meteran kain ditarik melintasi layar · *Susun*: pola potong dengan garis putus dan ukuran · *Gerak*: jarum menjahit garis dari bagian ke bagian · *Huruf*: Jost, Cutive Mono.

### C. Floral & Botanical

- `sage-garden` — **Kebun dapur dari atas** · *Buka*: pintu pagar didorong · *Susun*: denah petak kebun, tiap petak satu bagian · *Gerak*: tanaman tumbuh dari petak yang dilihat · *Huruf*: Gilda Display, Nunito Sans.
- `rose-bloom` — **Setangkai mawar raksasa** · *Buka*: kuncup membuka kelopak demi kelopak · *Susun*: konten berada di antara kelopak yang memotong layar · *Gerak*: kamera turun dari bunga, batang, sampai akar · *Huruf*: Gloock, Figtree.
- `wildflower-romance` — **Padang bunga tertiup angin** · *Buka*: rumput tersibak seperti dilalui orang · *Susun*: garis cakrawala rendah, teks di langit · *Gerak*: arah angin mengikuti arah scroll · *Huruf*: Caveat Brush, Alegreya Sans.
- `botanical-vintage` — **Lembar herbarium** · *Buka*: kertas pelindung tipis diangkat · *Susun*: spesimen besar dengan label, nomor, dan keterangan Latin · *Gerak*: garis penunjuk tergambar dari bunga ke detail acara · *Huruf*: IM Fell English, Special Elite.
- `peony-blossom` — **Lukisan sutra Tiongkok** · *Buka*: gulungan vertikal turun · *Susun*: vertikal asimetris, banyak ruang kosong · *Gerak*: peony terlukis sapuan demi sapuan · *Huruf*: Ma Shan Zheng sebagai aksen, Cormorant.

### D. Romantic & Pastel

- `blush-romance` — **Pita satin** · *Buka*: simpul pita ditarik sampai lepas · *Susun*: pita panjang berkelok menjadi jalur baca · *Gerak*: pita terurai mengikuti scroll · *Huruf*: Pinyon Script, Quattrocento Sans.
- `lavender-dream` — **Kelambu di pagi hari** · *Buka*: dua lapis kain tipis tersibak angin · *Susun*: teks besar tenang di balik lapisan kain · *Gerak*: kain bereaksi pada kecepatan scroll · *Huruf*: Bellefair, Hind.
- `pastel-love` — **Etalase toko kue** · *Buka*: penutup kotak kue diangkat · *Susun*: rak kue bertingkat, tiap kue satu informasi · *Gerak*: kue berlapis tersusun menjadi hitung mundur · *Huruf*: Chicle, Quicksand.
- `pink-serenity` — **Kertas marmer Ebru** · *Buka*: tinta diteteskan ke air dan ditarik sisir · *Susun*: motif penuh layar dengan bidang teks potong lurus · *Gerak*: pola marmer berubah alirannya · *Huruf*: Marcellus, Work Sans.
- `sweet-memories` — **Kaleng kenangan masa kecil** · *Buka*: tutup kaleng biskuit dibuka, isi berhamburan · *Susun*: foto, kancing, karcis, dan surat berserak · *Gerak*: benda bisa digeser dan berputar secara fisik · *Huruf*: Gaegu, Cabin.

### E. Traditional Indonesia

- `javanese-heritage` — **Pertunjukan wayang kulit** · *Buka*: blencong menyala, gunungan dicabut dari tengah kelir · *Susun*: kelir penuh layar, bayangan sebagai ilustrasi · *Gerak*: bayangan wayang bergerak untuk tiap babak kisah · *Huruf*: Forum, Alegreya.
- `sundanese-romance` — **Kawih dan kacapi** · *Buka*: senar kacapi dipetik satu per satu, getarannya membuka layar · *Susun*: senar vertikal sebagai grid · *Gerak*: senar bergetar saat disentuh · *Huruf*: Philosopher, Mukta.
- `batik-elegance` — **Proses membatik** · *Buka*: canting menggores malam di kain mori · *Susun*: satu kain panjang dari sketsa ke warna jadi · *Gerak*: kain tercelup indigo mengikuti scroll · *Huruf*: Cormorant Infant, Sarabun.
- `minang-royal` — **Tenun songket di alat tenun** · *Buka*: benang emas menenun nama baris demi baris · *Susun*: pita motif mendatar bergantian dengan teks · *Gerak*: sekoci melintas dan menambah baris tenun · *Huruf*: Cinzel Decorative secukupnya, Gelasio.
- `bali-paradise` — **Lukisan Kamasan** · *Buka*: candi bentar terbelah dari ilustrasi datar · *Susun*: panel cerita padat seperti lukisan klasik · *Gerak*: penjor melengkung dan berayun di sepanjang halaman · *Huruf*: Grenze Gotisch sebagai aksen, Gelasio.

### F. Islamic Wedding

- `islamic-emerald` — **Keramik zellige** · *Buka*: ubin tersusun dari tengah membentuk bintang · *Susun*: bidang ubin penuh dan bidang polos bergantian · *Gerak*: ubin berputar seperempat putaran membentuk motif baru · *Huruf*: Reem Kufi, Amiri.
- `white-mosque` — **Cahaya di pelataran masjid** · *Buka*: bayangan tiang bergeser seperti fajar · *Susun*: ruang putih, arsitektur hanya dari bayangan · *Gerak*: arah bayangan berubah dari subuh ke magrib · *Huruf*: El Messiri, Mulish.
- `golden-geometry` — **Konstruksi geometri jangka** · *Buka*: jangka menggambar lingkaran dan garis · *Susun*: garis konstruksi terlihat sebagai grid · *Gerak*: pola girih tergambar lengkap di akhir halaman · *Huruf*: Aref Ruqaa, IBM Plex Sans.
- `islamic-minimal` — **Surat tulisan tangan** · *Buka*: kertas polos, tinta menulis salam · *Susun*: satu surat menerus, tanpa kotak · *Gerak*: goresan kalam menandai pergantian bagian · *Huruf*: Scheherazade New, Crimson Pro.
- `arabesque-royal` — **Lentera logam berlubang** · *Buka*: lentera dinyalakan, pola cahaya menyebar ke dinding · *Susun*: gelap, teks di bidang terang · *Gerak*: proyeksi pola berputar pelan · *Huruf*: Lateef, Rosario.

### G. Rustic & Earth Tone

- `terracotta-sunset` — **Keramik di meja putar** · *Buka*: tanah liat berputar dan naik menjadi kendi · *Susun*: siluet kendi membagi halaman · *Gerak*: bentuk kendi berubah dari bagian ke bagian · *Huruf*: Young Serif, Outfit.
- `rustic-wood` — **Cukil kayu** · *Buka*: pahat menyerut permukaan, nama muncul · *Susun*: cetakan dua warna tebal · *Gerak*: rol tinta melintas lalu gambar tercetak · *Huruf*: Rye secukupnya, Bitter.
- `bohemian-wedding` — **Makrame** · *Buka*: tali-tali jatuh lalu tersimpul · *Susun*: hiasan gantung vertikal, foto terselip di simpul · *Gerak*: tali berayun dengan pegas · *Huruf*: Amatic SC, Cabin.
- `mediterranean-love` — **Ubin azulejo** · *Buka*: ubin dipasang satu per satu di dinding · *Susun*: mural biru putih besar · *Gerak*: potongan mural bergeser lalu cocok · *Huruf*: Almendra Display, Lato.
- `autumn-romance` — **Kolase daun kering** · *Buka*: angin meniup tumpukan daun, kertas terlihat · *Susun*: daun besar ditekan di antara halaman · *Gerak*: warna daun berubah dari hijau ke merah · *Huruf*: Goudy Bookletter 1911, Cabin.

### H. Modern & Futuristic

- `aura-glass` — **Foto aura Polaroid** · *Buka*: film instan mencuci, warna aura muncul · *Susun*: potret besar dan catatan pembacaan warna · *Gerak*: warna aura berbeda di tiap bagian · *Huruf*: Syne, DM Mono.
- `celestial-orbit` — **Peta bintang cetak kuno** · *Buka*: cakram astrolabe berputar ke tanggal pernikahan · *Susun*: peta bundar besar dengan keterangan di tepi · *Gerak*: cakram berputar mengikuti scroll · *Huruf*: IM Fell Double Pica, Spectral.
- `aurora-glow` — **Stasiun riset kutub** · *Buka*: sinyal radio ditemukan, frekuensi mengunci · *Susun*: log observasi di atas foto aurora · *Gerak*: grafik gelombang menjadi pita aurora · *Huruf*: Chivo Mono, Chivo.
- `gradient-modern` — **Cetak risograf** · *Buka*: dua pelat warna bergeser lalu bertumpuk · *Susun*: bentuk besar, warna tumpang tindih, butiran cetak · *Gerak*: pelat warna sedikit meleset saat digulir · *Huruf*: Bricolage Grotesque.
- `crystal-dreams` — **Prisma optik** · *Buka*: cahaya putih masuk prisma dan terurai · *Susun*: garis cahaya diagonal membelah halaman · *Gerak*: sudut spektrum mengikuti scroll · *Huruf*: Megrim sebagai aksen, Exo 2.

### I. Cinematic & Artistic

- `cinematic-love` — **Halaman layanan streaming fiktif** · *Buka*: layar pilih profil "Tamu: [nama]" · *Susun*: poster utama, baris episode, detail tayang · *Gerak*: poster membesar menjadi cuplikan · *Huruf*: Bebas Neue, Inter Tight.
- `vintage-cinema` — **Loket bioskop 1950** · *Buka*: lampu papan nama menyala, karcis keluar · *Susun*: papan huruf bioskop dan poster lukis · *Gerak*: huruf papan diganti satu per satu · *Huruf*: Limelight, Oswald.
- `film-memories` — **Kamar gelap foto** · *Buka*: lampu merah, foto muncul di baki pengembang · *Susun*: foto dijepit di tali, catatan di tepi · *Gerak*: tiap foto tercuci saat masuk layar · *Huruf*: Courier Prime, Libre Franklin.
- `photo-journal` — **Lembar kontak fotografer** · *Buka*: kaca pembesar bergerak di atas negatif · *Susun*: strip bernomor dengan lingkaran pensil merah · *Gerak*: frame terpilih membesar penuh layar · *Huruf*: Permanent Marker, Space Mono.
- `love-storybook` — **Buku pop-up** · *Buka*: buku dibuka, kastel kertas berdiri · *Susun*: tiap bagian satu bentangan pop-up · *Gerak*: elemen kertas berdiri dan rebah pada engselnya · *Huruf*: Mountains of Christmas secukupnya, Andika.

### J. Nature & Destination

- `tropical-paradise` — **Poster wisata cetak saring 1960** · *Buka*: empat lapis warna tercetak bergantian · *Susun*: bidang warna datar, tipografi poster besar · *Gerak*: lapisan pemandangan bergeser saat digulir · *Huruf*: Lilita One, Josefin Sans.
- `ocean-breeze` — **Menyelam** · *Buka*: garis air naik melewati layar · *Susun*: kedalaman bertambah, penanda meter di sisi · *Gerak*: cahaya memudar dan makhluk laut muncul sesuai kedalaman · *Huruf*: Comfortaa, Nunito.
- `mountain-romance` — **Peta kontur** · *Buka*: garis ketinggian tergambar dari puncak · *Susun*: jalur pendakian menghubungkan bagian · *Gerak*: titik pendaki berjalan di jalur · *Huruf*: Saira Condensed, Overpass Mono.
- `sunset-beach` — **Matahari satu halaman** · *Buka*: matahari besar turun menyentuh laut · *Susun*: satu lingkaran matahari di tempat tetap, teks bergerak · *Gerak*: matahari terbenam selama scroll, berakhir malam · *Huruf*: Righteous, Kumbh Sans.
- `secret-garden` — **Labirin tanaman pagar** · *Buka*: kunci berkarat diputar, pintu ivy terbuka · *Susun*: labirin dari atas dengan ruang-ruang rahasia · *Gerak*: jalur terbuka saat tamu memilih arah · *Huruf*: Almendra, Vollkorn.

### K. Ultra Luxury & Royal

- `royal-palace-gold` — **Iring-iringan kereta kencana** · *Buka*: gerbang istana dibuka penjaga · *Susun*: panorama prosesi mendatar · *Gerak*: kereta berjalan melintasi tiap bagian · *Huruf*: Cinzel, Cardo.
- `diamond-eternity` — **Gambar kerja pemotong berlian** · *Buka*: batu mentah dipotong segi demi segi · *Susun*: diagram faset dan angka presisi · *Gerak*: berlian berputar, faset berbeda memantulkan foto (3D ringan) · *Huruf*: Tenor Sans, Red Hat Mono.
- `black-tie-affair` — **Setelan tuksedo** · *Buka*: dasi kupu-kupu ditarik lepas · *Susun*: kerah dan kancing sebagai sumbu tengah · *Gerak*: kancing terbuka satu per satu untuk tiap bagian · *Huruf*: Limelight aksen, Montserrat.
- `the-grand-ballroom` — **Kartu dansa** · *Buka*: lampu kristal menyala bertahap · *Susun*: daftar dansa bernomor sebagai rangkaian acara · *Gerak*: pasangan siluet berdansa waltz di lantai · *Huruf*: Monsieur La Doulaise, Cormorant Garamond.
- `imperial-versailles` — **Taman formal dari udara** · *Buka*: denah simetris tergambar, air mancur menyala · *Susun*: parter simetris besar · *Gerak*: kamera naik dari taman ke istana · *Huruf*: Petit Formal Script, Libre Caslon.

### L. Modern Editorial & Fashion

- `vogue-wedding` — **Sampul majalah mode fiktif** · *Buka*: beberapa edisi sampul berganti cepat lalu berhenti · *Susun*: foto penuh, teks sampul tumpang tindih di belakang kepala · *Gerak*: judul bergerak di belakang foto terpotong · *Huruf*: Bodoni Moda, Archivo Narrow.
- `the-modern-muse` — **Patung di museum** · *Buka*: kain penutup patung ditarik · *Susun*: objek tunggal di ruang kosong, keterangan kecil · *Gerak*: patung berputar mengikuti scroll · *Huruf*: Gupter, Albert Sans.
- `maison-de-love` — **Kotak rumah mode** · *Buka*: pita dilepas, kertas tisu tersibak · *Susun*: label jahit, kartu bahan, contoh kain · *Gerak*: lembar tisu terbuka lapis demi lapis · *Huruf*: Gilda Display, Tenor Sans.
- `monochrome-story` — **Novel grafis hitam putih** · *Buka*: panel terbuka dengan sapuan tinta · *Susun*: panel komik tidak sama besar · *Gerak*: panel bergeser dan tinta mengisi bayangan · *Huruf*: Bangers aksen, Patrick Hand.
- `the-new-classic` — **Studio cetak letterpress** · *Buka*: huruf logam disusun lalu ditekan · *Susun*: tipografi campuran seperti poster cetak lama · *Gerak*: huruf tercetak menekan kertas · *Huruf*: Abril Fatface, Old Standard TT.

### M. Romantic Cinematic

- `our-forever-film` — **Naskah film** · *Buka*: papan clapper ditutup · *Susun*: format skenario: INT., EXT., dialog · *Gerak*: naskah berubah menjadi adegan foto · *Huruf*: Courier Prime saja.
- `golden-hour-promise` — **Jendela sore** · *Buka*: tirai dibuka, cahaya masuk dari samping · *Susun*: foto dinding dengan bayangan kisi jendela · *Gerak*: cahaya jendela bergeser melewati foto · *Huruf*: Rosarivo, Mulish.
- `a-love-in-paris` — **Buku sketsa di kafe** · *Buka*: cangkir kopi diangkat, meninggalkan noda · *Susun*: sketsa tinta kota di serbet dan nota · *Gerak*: garis bangunan tergambar saat digulir · *Huruf*: Over the Rainbow, Josefin Slab.
- `cinema-paradiso-love` — **Ruang proyektor** · *Buka*: rol film berputar, hitung mundur 3-2-1 · *Susun*: strip film vertikal penuh layar · *Gerak*: frame berjalan seperti film dengan getar halus · *Huruf*: Federo, Vollkorn.
- `the-lasting-moment` — **Flipbook** · *Buka*: ibu jari membalik halaman cepat, pasangan bergerak · *Susun*: buku kecil di tengah, catatan di sekitarnya · *Gerak*: scroll membalik urutan gambar animasi · *Huruf*: Kalam, Asap.

### N. Luxury Floral & Garden

- `white-orchid-palace` — **Fotografi makro anggrek** · *Buka*: fokus kamera menemukan kelopak · *Susun*: satu bunga per layar, sangat dekat · *Gerak*: kedalaman fokus berpindah · *Huruf*: Bellefair, Jost.
- `eternal-rose-garden` — **Lukisan minyak still life Belanda** · *Buka*: lilin menyala, lukisan gelap terungkap · *Susun*: lukisan penuh, teks di area gelap · *Gerak*: bunga mekar dan lilin memendek · *Huruf*: Jacques Francois, Cardo.
- `the-secret-conservatory` — **Rumah kaca Victoria** · *Buka*: embun di kaca diusap jari · *Susun*: rangka besi kaca sebagai grid tidak rata · *Gerak*: panel jendela terbuka dan tanaman merambat · *Huruf*: Fanwood Text, Lato.
- `wisteria-romance` — **Terowongan wisteria** · *Buka*: rumpun bunga terangkat seperti tirai · *Susun*: perspektif satu titik, konten makin dekat · *Gerak*: berjalan maju di terowongan berlapis · *Huruf*: Bilbo Swash Caps, Sorts Mill Goudy.
- `pearl-blossom` — **Lukisan kipas Jepang** · *Buka*: kipas lipat dibuka · *Susun*: konten di bilah kipas dan ruang kosong · *Gerak*: ranting sakura tumbuh melintasi bilah · *Huruf*: Shippori Mincho.

### O. Futuristic & Digital Luxury

- `aurora-infinity` — **Kain cahaya** · *Buka*: satu garis cahaya melebar menjadi tirai · *Susun*: hampir tanpa elemen, tipografi besar · *Gerak*: shader tirai cahaya bereaksi pada sentuhan (WebGL) · *Huruf*: Unbounded, Manrope.
- `crystal-universe` — **Geode** · *Buka*: batu retak dan terbelah · *Susun*: dinding batu di tepi, konten di rongga · *Gerak*: kristal tumbuh saat digulir · *Huruf*: Tomorrow, Barlow.
- `neon-romance` — **Gang papan neon malam hujan** · *Buka*: neon berkedip lalu menyala · *Susun*: papan toko bertumpuk, tiap papan satu informasi · *Gerak*: pantulan neon beriak di genangan · *Huruf*: Neonderthaw, Barlow Condensed.
- `liquid-glass-love` — **Tetesan air di lensa** · *Buka*: tetes jatuh dan membiaskan foto · *Susun*: tipografi besar dibiaskan tetes, tanpa panel kaca · *Gerak*: tetes menyatu dan mengalir · *Huruf*: Red Hat Display.
- `stellar-wedding` — **Pusat kendali misi** · *Buka*: hitung mundur peluncuran · *Susun*: panel telemetri, lintasan, daftar periksa · *Gerak*: roket menempuh lintasan sampai hari H · *Huruf*: Share Tech Mono, Rajdhani.

### P. Indonesian Heritage Premium

- `keraton-mataram` — **Prosesi keraton** · *Buka*: gong dipukul, regol dibuka · *Susun*: relief prosesi mendatar berlapis · *Gerak*: barisan abdi dalem berjalan · *Huruf*: Cormorant Unicase, Gentium Book Plus.
- `royal-joglo` — **Maket joglo kertas** · *Buka*: potongan kertas dirakit: umpak, saka guru, atap · *Susun*: bangunan dilihat dari potongan samping · *Gerak*: kamera masuk dari pendopo ke dalem · *Huruf*: Marcellus SC, Alegreya Sans.
- `siger-maharani` — **Kain tapis Lampung** · *Buka*: benang emas menyulam siger Lampung sembilan lekuk · *Susun*: pita sulam mendatar dengan motif kapal · *Gerak*: sulaman bertambah di tepi halaman · *Huruf*: Metamorphous secukupnya, Gelasio.
- `minang-pusako` — **Ukiran rumah gadang** · *Buka*: pahat mengungkap ukiran lalu warna diisi · *Susun*: dinding berukir dengan jendela berisi konten · *Gerak*: daun jendela terbuka satu per satu · *Huruf*: Uncial Antiqua aksen, Gelasio.
- `sunda-puspa` — **Ronce melati** · *Buka*: benang menarik kuntum melati menjadi untaian · *Susun*: untaian menggantung dari atas, siger Sunda di tengah · *Gerak*: untaian memanjang dan berayun · *Huruf*: Cormorant Upright, Hind.

### Q. Islamic Luxury & Spiritual

- `noor-al-hayat` — **Naskah iluminasi** · *Buka*: sampul kulit dibuka, emas daun berkilat · *Susun*: halaman naskah dengan bingkai dan catatan tepi · *Gerak*: iluminasi emas terisi perlahan · *Huruf*: Amiri, Cormorant.
- `jannah-garden` — **Taman chahar bagh** · *Buka*: air mengalir di empat kanal · *Susun*: taman dibagi empat oleh kanal · *Gerak*: air mengalir dari satu bagian ke bagian berikutnya · *Huruf*: Mirza, Cardo.
- `sakinah-serenity` — **Tasbih kayu** · *Buka*: butir tasbih bergeser satu per satu · *Susun*: garis tunggal dengan butir penanda bagian · *Gerak*: butir maju setiap pindah bagian · *Huruf*: Harmattan, Source Serif 4.
- `royal-mosque` — **Interior kubah** · *Buka*: pandangan naik ke pusat kubah · *Susun*: cincin konsentris muqarnas · *Gerak*: kubah berputar dan cahaya jendela bergeser · *Huruf*: Rakkas aksen, Markazi Text.
- `barakah-eternal` — **Tenun sajadah** · *Buka*: benang lungsi terpasang, motif mulai ditenun · *Susun*: komposisi vertikal dengan mihrab tenun · *Gerak*: baris tenun naik mengikuti scroll · *Huruf*: Katibeh, Alegreya.

### R. Destination & Nature Luxury

- `amalfi-forever` — **Label krat lemon** · *Buka*: tutup krat kayu dicongkel · *Susun*: label buah vintage dengan ilustrasi besar · *Gerak*: lemon menggelinding antar bagian · *Huruf*: Lobster Two, Sansita.
- `santorini-promise` — **Tangga kota putih** · *Buka*: pintu biru dibuka ke laut · *Susun*: blok rumah bertingkat isometrik · *Gerak*: menuruni tangga dari puncak ke dermaga · *Huruf*: GFS Didot, Commissioner.
- `bali-cliff-romance` — **Panggung Kecak saat senja** · *Buka*: lingkaran penari membuka · *Susun*: lingkaran api dan siluet di tebing · *Gerak*: tangan penari bergelombang mengikuti scroll · *Huruf*: Caudex, Mukta.
- `maldives-serenity` — **Kaca dasar perahu** · *Buka*: riak air mereda sampai jernih · *Susun*: pandangan dari atas ke karang · *Gerak*: distorsi riak air dan perahu melintas · *Huruf*: Julius Sans One, Mulish.
- `swiss-alpine-love` — **Kereta gunung** · *Buka*: peluit, kereta keluar terowongan · *Susun*: jendela kabin dengan pemandangan · *Gerak*: pemandangan berlari di jendela, stasiun menjadi bagian · *Huruf*: Barlow Condensed, Barlow.

### S. Artistic & Creative

- `watercolor-memories` — **Palet cat air basah** · *Buka*: kuas basah menyentuh kertas, warna merembes · *Susun*: lukisan tanpa tepi, teks tulisan pensil · *Gerak*: warna merembes mengungkap foto · *Huruf*: Reenie Beanie, Lora.
- `the-love-museum` — **Denah tur museum** · *Buka*: tiket museum disobek · *Susun*: ruang-ruang galeri mendatar dengan plakat · *Gerak*: berjalan dari ruang ke ruang, lampu lukisan menyala · *Huruf*: Hanken Grotesk, Libre Caslon Text.
- `paper-theatre` — **Teater mainan kertas** · *Buka*: tirai kertas digulung, kaki panggung masuk · *Susun*: panggung tetap, adegan berganti di dalamnya · *Gerak*: latar meluncur di rel dan tokoh digerakkan stik · *Huruf*: Fascinate Inline aksen, Neuton.
- `vintage-postcard` — **Rak kartu pos** · *Buka*: rak putar berhenti di satu kartu, lalu dibalik · *Susun*: depan bergambar, belakang tulisan dan prangko · *Gerak*: kartu dibalik dan cap pos menghantam · *Huruf*: Damion, Special Elite.
- `love-chapter-book` — **Novel di kereta malam** · *Buka*: pembatas buku ditarik, buku jatuh terbuka · *Susun*: teks prosa panjang yang bisa dibaca, foto sebagai ilustrasi bab · *Gerak*: garis bawah pensil muncul pada kalimat penting · *Huruf*: Libre Baskerville, Homemade Apple.

### T. Premium Interactive

- `the-grand-entrance-3d` — **Gerbang raksasa 3D** · *Buka*: tamu menahan tombol untuk mendorong pintu · *Susun*: lorong 3D dengan gerbang berlapis · *Gerak*: setiap gerbang punya mekanisme buka berbeda (WebGL) · *Huruf*: Forum, Figtree.
- `pixel-wedding-village` — **Game desa pixel sungguhan** · *Buka*: layar judul "Tekan Mulai" · *Susun*: peta ubin penuh layar, tokoh berjalan ke bangunan · *Gerak*: tap untuk berjalan, bangunan membuka informasi, sediakan mode menu · *Huruf*: Pixelify Sans, VT323.
- `enchanted-forest` — **Lentera di hutan gelap** · *Buka*: korek menyalakan lentera · *Susun*: hutan gelap, hanya sekitar jari yang terang · *Gerak*: cahaya mengikuti jari dan binatang mengintip · *Huruf*: Macondo, Alegreya.
- `the-floating-island` — **Balon udara** · *Buka*: api balon menyala, tali dilepas · *Susun*: pulau-pulau melayang disusun vertikal · *Gerak*: balon naik dari pulau ke pulau · *Huruf*: Cherry Swash, Nunito.
- `forever-universe` — **Planetarium mini** · *Buka*: kubah gelap, proyektor menyala · *Susun*: ruang 3D yang bisa diputar · *Gerak*: tamu menghubungkan bintang untuk membuka cerita (WebGL) · *Huruf*: Gruppo, Jura.

### U. Adventure & Nature

- `bromo-sunrise-promise` — **Jip di lautan pasir** · *Buka*: lampu jip menembus kabut · *Susun*: jejak ban menjadi garis waktu · *Gerak*: jip melaju, debu naik, langit fajar berubah · *Huruf*: Big Shoulders Display, Barlow.
- `rinjani-eternal-love` — **Buku izin pendakian** · *Buka*: buku lusuh distempel di pos · *Susun*: formulir, cap pos, daftar logistik · *Gerak*: cap pos bertambah tiap bagian · *Huruf*: Stint Ultra Condensed, Cutive Mono.
- `merbabu-above-the-clouds` — **Lautan awan** · *Buka*: kamera naik menembus awan · *Susun*: puncak menyembul, teks di antara awan · *Gerak*: lapisan awan bergeser dengan kedalaman · *Huruf*: Questrial, Fahkwang.
- `prau-golden-morning` — **Pagi di dalam tenda** · *Buka*: ritsleting tenda dibuka · *Susun*: pemandangan dibingkai bukaan tenda · *Gerak*: pintu tenda berkibar dan uap kopi naik · *Huruf*: Londrina Solid, Karla.
- `ranu-kumbolo-story` — **Pantulan danau** · *Buka*: kerikil dilempar, riak membuka nama · *Susun*: simetri atas bawah, teks dan pantulannya · *Gerak*: pantulan bergelombang dan beda waktu · *Huruf*: Bellota Text, Lora.
- `sindoro-sumbing-romance` — **Dua gunung, dua cerita** · *Buka*: dua siluet mendekat dari kiri dan kanan · *Susun*: layar terbelah untuk dua mempelai, bertemu di tengah · *Gerak*: dua jalur scroll menyatu pada bagian lamaran · *Huruf*: Epilogue.
- `lawu-forest-promise` — **Hutan pinus berkabut** · *Buka*: senter menyapu batang pohon · *Susun*: batang pinus vertikal sebagai kolom · *Gerak*: berjalan di antara batang berlapis · *Huruf*: Eczar, Hind.
- `ijen-blue-romance` — **Api biru** · *Buka*: gelap total, api biru menyala · *Susun*: hitam pekat, api sebagai satu-satunya cahaya · *Gerak*: api bergerak mengikuti jari · *Huruf*: Saira Stencil One, Saira.
- `kerinci-skybound` — **Papan ketinggian** · *Buka*: angka mdpl berputar sampai 3.805 · *Susun*: penggaris ketinggian vertikal, dari kebun teh ke puncak · *Gerak*: vegetasi dan suhu berubah menurut ketinggian · *Huruf*: Teko, Mukta.
- `kelimutu-three-colors` — **Tiga danau, tiga babak** · *Buka*: tiga tetes warna jatuh membentuk danau · *Susun*: tiga bidang warna besar · *Gerak*: warna danau berganti di tiap babak · *Huruf*: Anybody variabel.
- `papandayan-edelweiss` — **Buku lapangan ahli botani** · *Buka*: karet buku dilepas · *Susun*: sketsa edelweiss, catatan cuaca, koordinat · *Gerak*: sketsa pensil tergambar lalu diwarnai · *Huruf*: Nanum Pen Script, Cutive.
- `gede-pangrango-forest` — **Kamera satwa liar** · *Buka*: sensor gerak aktif, foto terekam · *Susun*: rekaman bercap waktu dan suhu · *Gerak*: satwa melintas di antara rekaman · *Huruf*: B612 Mono, Encode Sans.
- `puncak-andong` — **Lampu tenda malam hari** · *Buka*: tenda-tenda menyala satu per satu · *Susun*: punggungan panjang mendatar di bawah bintang · *Gerak*: malam berubah menjadi fajar · *Huruf*: Fredoka, Asap.
- `kawah-putih-serenity` — **Foto tintype** · *Buka*: pelat perak dituangi cairan · *Susun*: foto pucat besar, tepi cairan tidak rata · *Gerak*: kabut mengungkap dan menutup · *Huruf*: Cormorant SC, Inconsolata.
- `dieng-highland-love` — **Relief candi** · *Buka*: lumut tersapu dari batu · *Susun*: panel relief berurutan · *Gerak*: arah cahaya membuat relief menonjol · *Huruf*: Caesar Dressing aksen, Vollkorn.
- `raja-ampat-paradise` — **Peta harta pelaut** · *Buka*: peta kulit dibentangkan · *Susun*: kepulauan sebagai simpul informasi · *Gerak*: perahu mengikuti garis putus antar pulau · *Huruf*: Pirata One aksen, Rosarivo.
- `nusa-penida-cliff-romance` — **Kertas sobek berlapis** · *Buka*: kertas disobek, laut terlihat di baliknya · *Susun*: garis tebing dibentuk tepi sobekan · *Gerak*: lapisan sobekan bergeser · *Huruf*: Rubik Mono One, Rubik.
- `tumpak-sewu-forever` — **Air terjun tipografi** · *Buka*: tirai air terbelah · *Susun*: komposisi sangat vertikal, huruf memanjang · *Gerak*: huruf dan foto mengalir turun seperti air · *Huruf*: Six Caps, Sofia Sans Condensed.
- `labuan-bajo-sunset` — **Buku harian kapal pinisi** · *Buka*: layar kapal dikembangkan · *Susun*: catatan pelayaran per hari dengan kompas · *Gerak*: kapal bergoyang dan jarum kompas berputar · *Huruf*: Kotta One, Zilla Slab.
- `tropical-rainforest-love` — **Kolase guntingan kertas** · *Buka*: gunting memotong daun dari kertas warna · *Susun*: bentuk daun datar besar dan tegas · *Gerak*: potongan disusun ulang di tiap bagian · *Huruf*: Chango aksen, Outfit.

### V. Immersive 3D

- `royal-wedding-mansion` — **Rumah besar yang dijelajahi** · *Buka*: ganti kartu sampul dengan gerbang di dalam adegan 3D · *Susun*: tiap ruang punya bahan, cahaya, dan suara sendiri · *Gerak*: lilin menyala dan pintu merespons saat tamu mendekat · *Huruf*: Playfair Display, Figtree. Pertahankan versi ringan 2D.

## 10. Urutan kerja

1. **Pondasi.** Pisahkan data dari tampilan. Buat satu template percontohan: `javanese-heritage`. Berhenti dan minta persetujuan.
2. **Gelombang 1, dua belas template paling berbeda:** `pixel-wedding-village`, `paper-theatre`, `cinematic-love`, `modern-monochrome`, `batik-elegance`, `botanical-vintage`, `neon-romance`, `islamic-emerald`, `vintage-postcard`, `bromo-sunrise-promise`, `royal-burgundy`, `love-storybook`. Tunjukkan lembar kontak. Berhenti dan minta persetujuan.
3. **Gelombang berikutnya**, 10 sampai 12 template sekali jalan, dicampur antar kategori supaya tidak saling meniru.
4. Template lama tetap aktif sampai penggantinya disetujui. Undangan pelanggan yang sudah terbit tidak boleh berubah tampilan tanpa persetujuan mereka.

Jangan mengerjakan semuanya sekaligus dengan satu komponen generik. Lebih baik 12 template yang benar-benar jadi daripada 121 yang setengah jadi.

## 11. Untuk setiap template, serahkan

1. Konsep dalam 3 kalimat, palet, font, dan daftar aset.
2. Sketsa urutan pembuka: keadaan awal, tengah, dan akhir.
3. Kode.
4. Tangkapan layar 390px: sampul, tengah pembuka, hero, kisah, acara, galeri, RSVP.
5. Hasil daftar periksa di bawah.

## 12. Daftar periksa lulus

- [ ] Tidak ada `rounded-xl`, `2xl`, atau `3xl`; setiap `rounded-full` punya alasan dari bendanya.
- [ ] Sampul bisa dibedakan dari semua template lain dalam hitam putih.
- [ ] Pembuka, tata letak, dan gerak khas tidak dipakai template lain.
- [ ] Bendanya tetap terasa di RSVP, hitung mundur, dan hadiah, bukan hanya di sampul.
- [ ] Yang dijanjikan deskripsi katalog benar-benar terlihat di layar.
- [ ] Nama tamu, tanggal, lokasi, dan RSVP ditemukan dalam 10 detik oleh orang yang belum pernah melihatnya.
- [ ] Lancar di Android kelas menengah, tanpa pergeseran tata letak.
- [ ] Berfungsi dengan `prefers-reduced-motion`, keyboard, dan tanpa musik.
- [ ] Sapaan, busana, motif, dan aksara sesuai adat atau agamanya dan sudah ditandai untuk diperiksa ahli.
- [ ] Tahan terhadap nama panjang, data kosong, 1 foto, dan 20 foto.

Mulai dari langkah 1. Sebelum menulis kode, laporkan struktur renderer yang kamu temukan dan daftar aset untuk `javanese-heritage`.
