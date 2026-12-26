# Audit EverAfter dan perbandingan dengan undangan digital lain

Diperiksa 26 Desember 2026, di lebar layar 390px.

## Cara pemeriksaan

- HTML ke-121 halaman demo diambil dan dihitung strukturnya. Sampul dan hero-nya dijejerkan dalam lembar kontak.
- Animasi pembuka dijalankan langsung di 4 template saja: Midnight Gold, Javanese Heritage, Pixel Wedding Village, Paper Theatre. Royal Wedding Mansion hanya dilihat sampulnya; dunia 3D-nya tidak dijelajahi.
- Kompetitor dibuka langsung bila ditandai "dilihat". Sisanya dari deskripsi di situs mereka.
- Tidak ada data jumlah tayang, jadi "viral" di sini hanya terbukti untuk satu contoh (undangan ala Netflix yang diliput detikBali). Lainnya adalah produk yang sedang dipasarkan.

## Kenapa terasa monoton

| Temuan | Angka |
|---|---|
| Sampul pembuka berupa kartu sudut membulat di tengah: foto bulat, nama, kotak "Kepada Yth.", tombol pil | 120 dari 121 |
| Memakai 6 gambar demo yang sama | 100 dari 121 (80 di antaranya urutannya juga sama) |
| 20 template Adventure & Nature: hanya foto utama yang berbeda di 5 yang dirinci | 6 gambar lain tetap sama |
| Urutan bagian sama: sambutan, pasangan, kisah, hitung mundur, acara, galeri, RSVP, ucapan, hadiah, siaran | 100 template terverifikasi; Adventure & Nature mengikuti pola yang sama di contoh yang dicek |
| Set animasi masuk yang sama: geser naik 8 sampai 24px, membesar dari 0.94 atau 0.97 | 90 sampai 120 template, tergantung efeknya |
| Kelas `rounded-xl`, `2xl`, `3xl`, `full` per halaman | rata-rata sekitar 60 |
| Animasi CSS khusus di seluruh situs | 9, untuk 121 template |

Yang benar-benar berganti antar template hanya warna, pasangan font, ornamen sudut kecil, dan beberapa variasi letak hero.

### Janji deskripsi yang tidak terlihat di layar

- **Pixel Wedding Village** dijanjikan sebagai desa pixel-art tempat tamu berjalan. Yang tampil: empat kartu membulat dengan ikon garis.
- **Paper Theatre** dijanjikan sebagai diorama kertas 2.5D. Yang tampil: kartu putih membulat biasa.
- **Javanese Heritage** dan **Midnight Gold** memakai ilustrasi hero yang sama, hanya beda warna.

### Kesalahan konten yang perlu dibetulkan

- Sepuluh template adat memakai sapaan "Rahayu Sagung Dumadi" dan nama "Raden Bagus Aditya & Sekar Ayu Kinanti", termasuk Minang, Bali, Sunda, dan Lampung. Ini konten Jawa di template adat lain.
- Jumlah template tidak konsisten: beranda menulis 50 dan 120, katalog menulis 121.

## Pembanding

| Contoh | Status | Yang bisa dipelajari |
|---|---|---|
| [Nika, Wayang Tales](https://nika.id/template/wayang-tales) | Dilihat | Satu ilustrasi gaya wayang beber mengisi seluruh layar. Pembuka berupa gulungan di rol kayu, tanpa kartu. |
| [Nika, Daily Vows](https://nika.id/template/daily-vows) | Dilihat | Sampulnya benar-benar halaman depan koran. Menurut deskripsinya, foto sepia berubah berwarna saat digulir. |
| [Yumevite, Rakit Cinta](https://yumevite.id/template-preview/RakitCinta) | Dilihat | Pelaminan balok mainan tersusun sedikit demi sedikit mengikuti scroll. Gerak menjadi cerita. |
| [Yumevite, Coret Cinta](https://yumevite.id/template-preview/CoretCinta) | Dilihat | Selotip, kertas sobek, dan coretan pena. Semua elemen terasa dari satu buku. |
| [WithYou, Boarding Pass](https://withyou.id/vito-yuan-boarding) | Dilihat | Tombolnya "Check-in", nama tampil di papan keberangkatan, profil jadi paspor. Konsep masuk sampai ke kata-kata. |
| [WithYou, Keranjang](https://withyou.id/vito-yuan-keranjang) | Dilihat | Undangan sebagai halaman marketplace: harga Rp0, voucher, checkout. Lucu dan mudah dibagikan. |
| [Our Wedding Link, Burgundy Vintage](https://our-wedding.link/design/burgundy-vintage) | Dilihat | Amplop beludru dengan bunga dan foto menyembul. Tekstur terasa nyata, ada pilihan warna. |
| [Our Wedding Link, Isometric Village](https://our-wedding.link/design/game-isometric-village) | Dilihat | Desa pixel isometrik sungguhan. Ini yang dijanjikan Pixel Wedding Village. |
| [IndoInvite 91](https://indoinvite.com/s/1952/undangan/91?kpd=Bapak%20Budi&contoh=1) | Dilihat | Bunga cat air besar memotong tepi layar dan bergoyang. |
| [IndoInvite 114](https://indoinvite.com/s/1952/undangan/114?kpd=Bapak%20Budi&contoh=1) | Dilihat | Karangan bunga biru membingkai foto, ladang bunga di tepi bawah. |
| [IndoInvite 198](https://indoinvite.com/s/1952/undangan/198?kpd=Bapak%20Budi&contoh=1) | Dilihat | Pemandangan pohon berlapis, burung terbang, gulir otomatis. |
| [Undangan ala Netflix, detikBali](https://www.detik.com/bali/berita/d-7656904/viral-sejoli-bikin-undangan-pernikahan-bertema-netflix-dan-suvenir-blind-box) | Artikel | Terbukti viral. Foto prewedding dibuat seperti poster judul film. |

IndoInvite kuat di ilustrasi, tetapi geraknya sebagian besar masih muncul-geser standar dan font-nya kurang rapi. Ambil kekayaan gambarnya, jangan tata letaknya.

Dua demo tidak bisa dinilai: 3D Javanese di Our Wedding Link masih memuat setelah 7 detik, dan link Notflex di WithYou menampilkan tema Keranjang.

## Kesimpulan

Kompetitor yang menonjol memulai dari **satu benda atau dunia nyata**: koran, gulungan wayang, tiket, amplop. Bentuk, teks tombol, dan gerak lalu mengikuti benda itu. EverAfter memulai dari satu kerangka kartu lalu mengganti warnanya. Mengecilkan radius saja tidak cukup; kerangka bersamanya yang harus dilepas.
