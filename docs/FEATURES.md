# Dokumentasi Fitur — EverAfter

Dokumen ini merangkum seluruh **28 modul fitur** yang terdapat pada platform **EverAfter** berdasarkan inspeksi langsung terhadap kode sumber (`src/app/`, `src/components/`, `src/lib/`, `prisma/schema.prisma`) serta bukti pengujian otomatis di `tests/`.

## Keterangan Status Implementasi

- **Implemented**: UI, validasi, endpoint API, persistensi SQLite, dan verifikasi uji berfungsi penuh.
- **Partially implemented**: Fungsi inti berjalan, namun terdapat sub-fitur atau integrasi lanjutan yang baru disiapkan sebagian atau bergantung pada kredensial eksternal yang belum memiliki handler lengkap.
- **Planned**: Antarmuka/skema/abstraksi telah disiapkan, tetapi implementasi nyatanya belum dibangun.
- **Not implemented**: Belum ada implementasi di kode sumber.

---

## Ringkasan Status 28 Modul

| No | Modul | Status | Bukti Uji Utama |
| :--- | :--- | :--- | :--- |
| 1 | Dashboard | **Implemented** | `tests/e2e-http.test.ts` (`GET /app/dashboard` -> 200) |
| 2 | Authentication | **Partially implemented** | `tests/phase1-2.test.ts`, `tests/e2e-http.test.ts` (Email/Password OK; SMTP & Google OAuth belum aktif) |
| 3 | Wedding Workspace | **Implemented** | `tests/phase1-2.test.ts` |
| 4 | Partner Collaboration | **Implemented** | `tests/phase1-2.test.ts` |
| 5 | Wedding Profile | **Implemented** | `src/app/app/wedding-profile/page.tsx`, `src/app/api/wedding-profile/route.ts` |
| 6 | Checklist | **Implemented** | `tests/phase3-4.test.ts`, `tests/e2e-http.test.ts` |
| 7 | Timeline | **Implemented** | `tests/phase3-4.test.ts`, `src/app/app/timeline/page.tsx` |
| 8 | Calendar | **Implemented** | `tests/phase3-4.test.ts`, `tests/e2e-http.test.ts` |
| 9 | Budget Planner | **Implemented** | `tests/phase3-4.test.ts`, `tests/e2e-http.test.ts` |
| 10 | Savings Planner | **Implemented** | `tests/phase3-4.test.ts`, `tests/e2e-http.test.ts` |
| 11 | Mahar Management | **Implemented** | `tests/phase3-4.test.ts`, `tests/e2e-http.test.ts` |
| 12 | Seserahan Management | **Implemented** | `tests/phase3-4.test.ts`, `tests/e2e-http.test.ts` |
| 13 | Vendor Management | **Implemented** | `tests/phase5.test.ts`, `tests/e2e-http.test.ts` |
| 14 | Guest Management | **Implemented** | `tests/phase5.test.ts`, `tests/e2e-http.test.ts` |
| 15 | Digital Invitation | **Implemented** | `tests/phase5.test.ts`, `tests/e2e-http.test.ts` |
| 16 | WhatsApp Distribution | **Partially implemented** | `tests/phase5.test.ts` (Click-to-Chat lengkap; Cloud API outbound ada, webhook delivery belum ada) |
| 17 | RSVP | **Implemented** | `tests/phase5.test.ts`, `tests/e2e-http.test.ts` |
| 18 | QR Check-in | **Implemented** | `tests/phase5.test.ts`, `tests/e2e-http.test.ts` |
| 19 | Seating Planner | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 20 | Wedding Documents | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 21 | Outfit Management | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 22 | Wedding Rings | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 23 | Moodboard | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 24 | Wedding Rundown | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 25 | Gallery | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 26 | Notes | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |
| 27 | Notifications | **Partially implemented** | `tests/phase6-7.test.ts` (In-app & alert generator aktif; email/WA otomatis belum aktif) |
| 28 | After-Wedding Archive | **Implemented** | `tests/phase6-7.test.ts`, `tests/e2e-http.test.ts` |

---

## Rincian Setiap Modul

### 1. Dashboard
- **Tujuan**: Memberikan ringkasan eksekutif real-time mengenai progres persiapan, keuangan, tabungan, tamu, dan jadwal pernikahan.
- **Fungsionalitas**: Hitung mundur waktu nyata (`LiveCountdown`), progres tugas selesai (%), KPI total budget/pengeluaran/sisa saldo/tabungan/RSVP, grafik Recharts (`DashboardCharts`: perbandingan 6 kategori budget teratas & donat kontribusi tabungan berdua), tugas terdekat, agenda mendatang, ringkasan vendor & mahar, log aktivitas terbaru, dan tombol aksi cepat.
- **Alur Pengguna**: User login -> dialihkan ke `/app/dashboard` -> Server Component mengagregasi catatan SQLite milik workspace aktif -> menampilkan statistik dan navigasi cepat ke modul terkait.
- **Model Database**: `WeddingProfile`, `Task`, `Budget`, `BudgetCategory`, `Transaction`, `SavingsGoal`, `SavingsContribution`, `Vendor`, `VendorPayment`, `Guest`, `WeddingEvent`, `ActivityLog`, `DowryItem`.
- **Rute Terkait**: `/app/dashboard`.
- **Status**: **Implemented**.

### 2. Authentication
- **Tujuan**: Mengelola registrasi akun, login aman, verifikasi email, dan pemulihan kata sandi.
- **Fungsionalitas**: Registrasi + hashing kata sandi `bcryptjs`, login dengan rate limiter, logout yang menghapus sesi dari database, verifikasi email via token HMAC sekali pakai, lupa & reset kata sandi yang mencabut semua sesi aktif. *Catatan*: Pengiriman email SMTP aktual (Nodemailer) belum dipasang—saat `SMTP_HOST` kosong, tautan verifikasi/reset ditampilkan pada UI pengembangan. Login **Google OAuth** belum diimplementasikan.
- **Alur Pengguna**: Daftar (`/register`) -> terima link verifikasi -> onboarding (`/onboarding`) atau login (`/login`) -> masuk ke dashboard. Jika lupa sandi -> `/forgot-password` -> `/reset-password?token=...`.
- **Model Database**: `User`, `UserProfile`, `AccountSession`, `AuthToken`.
- **Rute Terkait**: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/verify-email`, `/api/auth/me`.
- **Status**: **Partially implemented** *(Email/Password & Session lengkap; SMTP mail delivery & Google OAuth belum diimplementasikan)*.

### 3. Wedding Workspace & Onboarding
- **Tujuan**: Menyediakan ruang kerja privat multi-tenant terisolasi per pasangan beserta inisialisasi data awal otomatis.
- **Fungsionalitas**: Wizard onboarding 4 langkah (data kedua mempelai + foto, tanggal & venue, konsep/adat/jenis pencatatan KUA atau Dukcapil, estimasi anggaran & tabungan). Submit menjalankan transaksi atomik `createWorkspaceWithDefaults()` yang membuat workspace, profil, 22 kategori tugas, tugas rekomendasi, milestone, 18 kategori budget, target tabungan, wadah mahar & 10 kategori seserahan, dokumen nikah awal, draft undangan digital, 3 template WhatsApp, dan 3 album galeri.
- **Alur Pengguna**: User baru tanpa workspace diarahkan ke `/onboarding` -> mengisi 4 langkah -> submit `POST /api/onboarding` -> unggah foto jika dipilih -> masuk ke `/app/dashboard`.
- **Model Database**: `WeddingWorkspace`, `WorkspaceMember`, `WeddingProfile`, beserta seluruh entitas default workspace.
- **Rute Terkait**: `/onboarding`, `/api/onboarding`.
- **Status**: **Implemented**.

### 4. Partner Collaboration
- **Tujuan**: Memungkinkan dua calon pengantin bekerja pada satu workspace bersama memakai akun berbeda (`OWNER` & `PARTNER`).
- **Fungsionalitas**: Pengaturan profil akun pribadi (`/api/profile`), kirim undangan email partner (khusus `OWNER`), salin link undangan `/invite/[token]`, batalkan undangan pending, penerimaan undangan yang memvalidasi kesesuaian email login dan menambahkan user sebagai `PARTNER`.
- **Alur Pengguna**: Owner buka `/app/settings` -> isi email pasangan -> salin tautan `/invite/[token]` -> Pasangan buka tautan -> daftar/login dengan email sama -> klik terima -> bergabung ke workspace.
- **Model Database**: `WorkspaceMember`, `WorkspaceInvitation`, `Notification`, `ActivityLog`.
- **Rute Terkait**: `/app/settings`, `/invite/[token]`, `/api/profile`, `/api/workspace/invite`, `/api/workspace/invite/[token]`, `/api/workspace/invite/[token]/accept`.
- **Status**: **Implemented**.

### 5. Wedding Profile
- **Tujuan**: Menyimpan dan memperbarui identitas lengkap pasangan, tanggal acara, lokasi, konsep, adat, dan jenis pencatatan nikah.
- **Fungsionalitas**: Edit nama kedua mempelai, nomor WhatsApp, unggah foto profil mempelai ke storage privat, atur tanggal utama/akad/resepsi, alamat venue, konsep, tema, adat, estimasi jumlah tamu, dan kategori registrasi (`KUA`, `DUKCAPIL`, `OTHER`).
- **Alur Pengguna**: Buka `/app/wedding-profile` -> ubah field & unggah foto -> simpan (`PATCH /api/wedding-profile`) -> nama workspace ikut diperbarui.
- **Model Database**: `WeddingProfile`, `WeddingWorkspace`, `StoredFile`.
- **Rute Terkait**: `/app/wedding-profile`, `/api/wedding-profile`.
- **Status**: **Implemented**.

### 6. Checklist
- **Tujuan**: Manajemen tugas persiapan pernikahan end-to-end.
- **Fungsionalitas**: 22 kategori bawaan + tambah kategori kustom, buat/edit/hapus tugas, prioritas (`LOW`–`URGENT`), tenggat waktu, PIC pasangan, catatan, pencarian & multi-filter, tombol generator tugas rekomendasi, dan 3 mode tampilan: **Daftar**, **Kanban drag-and-drop (`@dnd-kit`)**, dan **Kalender**. *(Catatan: Model `TaskComment` ada di skema Prisma namun UI/API komentar per tugas belum dibuat).*
- **Alur Pengguna**: Buka `/app/checklist` -> pilih tampilan -> tambah atau seret tugas ke kolom `DONE` -> `completedAt` tercatat dan progres dashboard ikut berubah.
- **Model Database**: `TaskCategory`, `Task` *(serta `TaskComment` yang belum aktif di UI)*.
- **Rute Terkait**: `/app/checklist`, `/api/tasks`, `/api/tasks/[id]`, `/api/tasks/categories`, `/api/tasks/generate`.
- **Status**: **Implemented**.

### 7. Timeline
- **Tujuan**: Menampilkan urutan kronologis seluruh tonggak persiapan pernikahan.
- **Fungsionalitas**: Menggabungkan `WeddingEvent` (milestone, fitting, rapat keluarga, gladi resik), tenggat `Task`, dan jatuh tempo `VendorPayment` ke dalam satu linimasa dengan filter sumber dan CRUD milestone.
- **Alur Pengguna**: Buka `/app/timeline` -> filter sumber agenda -> tambah/edit milestone atau tandai selesai.
- **Model Database**: `WeddingEvent`, `Task`, `VendorPayment`.
- **Rute Terkait**: `/app/timeline`, `/api/events`, `/api/events/[id]`.
- **Status**: **Implemented**.

### 8. Calendar
- **Tujuan**: Visualisasi jadwal bulanan dan mingguan pernikahan.
- **Fungsionalitas**: Mode tampilan **Bulanan** dan **Mingguan**, menampilkan agenda custom, tenggat tugas, jatuh tempo pembayaran vendor, dan jadwal fitting busana; klik tanggal untuk membuat atau menjadwal ulang agenda.
- **Alur Pengguna**: Buka `/app/calendar` -> beralih Bulanan/Mingguan -> klik sel tanggal -> isi dialog jadwal.
- **Model Database**: `WeddingEvent`, `Task`, `VendorPayment`, `OutfitSchedule`.
- **Rute Terkait**: `/app/calendar`, `/api/events`, `/api/events/[id]`.
- **Status**: **Implemented**.

### 9. Budget Planner
- **Tujuan**: Pengelolaan anggaran dan arus kas pernikahan dalam bilangan bulat Rupiah (`Int` IDR).
- **Fungsionalitas**: Atur batas anggaran total, 18 kategori default + kategori kustom dengan alokasi rencana vs aktual, peringatan otomatis *over-budget*, pencatatan pengeluaran & pemasukan (DP, cicilan, lunas, refund), tombol "Tandai Lunas" cepat, grafik perbandingan Recharts, ekspor CSV, dan ekspor laporan PDF (`jspdf`).
- **Alur Pengguna**: Buka `/app/budget` -> ubah pagu kategori atau catat transaksi -> pantau utilisasi dan ekspor laporan.
- **Model Database**: `Budget`, `BudgetCategory`, `Transaction`.
- **Rute Terkait**: `/app/budget`, `/api/budget`, `/api/budget/categories`, `/api/budget/categories/[id]`, `/api/transactions`, `/api/transactions/[id]`.
- **Status**: **Implemented**.

### 10. Savings Planner
- **Tujuan**: Melacak target tabungan pernikahan dan kontribusi masing-masing pasangan.
- **Fungsionalitas**: Atur target total & target bulanan/mingguan, kalkulator rekomendasi setoran otomatis berdasarkan sisa target dan waktu menuju hari-H, catat & hapus setoran dengan pembaruan saldo total transaksional, grafik pie kontribusi per penyetor, dan notifikasi otomatis saat target 100% tercapai.
- **Alur Pengguna**: Buka `/app/savings` -> catat setoran oleh salah satu pasangan -> total tabungan dan grafik langsung terbarui.
- **Model Database**: `SavingsGoal`, `SavingsContribution`.
- **Rute Terkait**: `/app/savings`, `/api/savings`, `/api/savings/contributions`, `/api/savings/contributions/[id]`.
- **Status**: **Implemented**.

### 11. Mahar Management
- **Tujuan**: Mengelola persiapan item mahar / mas kawin beserta biayanya.
- **Fungsionalitas**: Mendukung kategori `CASH`, `GOLD` (berat dalam gram), `JEWELRY`, `RELIGIOUS`, `PRAYER`, `CUSTOM`; input estimasi & harga aktual, foto referensi privat, status pembelian & kesiapan akad, serta toggle `syncToBudget` untuk sinkronisasi otomatis bebas duplikasi ke kategori Budget "Mahar".
- **Alur Pengguna**: Buka `/app/mahar` -> tambah item mahar -> saat dibeli & `syncToBudget` aktif, transaksi budget tercatat otomatis.
- **Model Database**: `Dowry`, `DowryItem`, `Transaction`.
- **Rute Terkait**: `/app/mahar`, `/api/mahar`, `/api/mahar/[id]`.
- **Status**: **Implemented**.

### 12. Seserahan Management
- **Tujuan**: Mengelola daftar belanja dan pengemasan box seserahan / hantaran.
- **Fungsionalitas**: 10 kategori bawaan + kategori kustom, jumlah & satuan item, foto referensi, filter status belum dibeli/sudah dibeli/sudah dikemas, toggle cepat checklist belanja & kemas, ekspor daftar CSV, serta toggle `syncToBudget` ke Budget.
- **Alur Pengguna**: Buka `/app/seserahan` -> tambah item hantaran per kategori -> tandai dibeli dan dikemas -> ekspor daftar jika perlu.
- **Model Database**: `Hantaran`, `HantaranCategory`, `HantaranItem`, `Transaction`.
- **Rute Terkait**: `/app/seserahan`, `/api/seserahan`, `/api/seserahan/[id]`, `/api/seserahan/categories`.
- **Status**: **Implemented**.

### 13. Vendor Management
- **Tujuan**: Pengelola catatan vendor privat pasangan (bukan marketplace publik).
- **Fungsionalitas**: 14 kategori vendor, informasi PIC & tautan chat WhatsApp, harga estimasi vs negosiasi, perbandingan 2–3 vendor berdampingan (*Compare Mode*), jadwal termin DP/cicilan/pelunasan dengan sinkronisasi otomatis ke Budget saat status `PAID`, dan unggah/unduh file kontrak PDF privat.
- **Alur Pengguna**: Buka `/app/vendors` -> tambah kandidat vendor -> bandingkan -> ubah status `BOOKED` -> kelola termin & unggah kontrak.
- **Model Database**: `Vendor`, `VendorPayment`, `VendorContract`, `Transaction`.
- **Rute Terkait**: `/app/vendors`, `/api/vendors`, `/api/vendors/[id]`, `/api/vendors/[id]/payments`, `/api/vendors/payments/[paymentId]`, `/api/vendors/[id]/contracts`.
- **Status**: **Implemented**.

### 14. Guest Management
- **Tujuan**: Mengelola seluruh daftar tamu, grup keluarga, kuota undangan, dan token QR unik.
- **Fungsionalitas**: CRUD tamu & grup keluarga, kategori tamu (`FAMILY`, `FRIEND`, `COLLEAGUE`, `VIP`, `NEIGHBOR`, `OTHER`), impor massal CSV (hingga 500 baris per impor), ekspor CSV, modal QR Code & salin tautan personal `/i/[slug]?to=<token>`.
- **Alur Pengguna**: Buka `/app/guests` -> tambah manual atau impor CSV -> sistem otomatis membuat `GuestInvitation` dan `InvitationToken` unik tiap tamu.
- **Model Database**: `GuestGroup`, `Guest`, `GuestInvitation`, `InvitationToken`.
- **Rute Terkait**: `/app/guests`, `/api/guests`, `/api/guests/[id]`, `/api/guests/groups`, `/api/guests/import`.
- **Status**: **Implemented**.

### 15. Digital Invitation
- **Tujuan**: Membangun dan mempublikasikan situs undangan pernikahan digital pasangan.
- **Fungsionalitas**: Pemilihan 4 template (`classic-ivory`, `sage-botanical`, `modern-editorial`, `javanese-heritage`), kustomisasi slug `/i/[slug]`, switch Publikasikan/Draft, unggah foto cover/mempelai/galeri/QRIS/musik MP3 ke storage publik (`/api/public-media/[id]`), jadwal akad & resepsi, link Google Maps, Love Story, Amplop Digital, pengaturan warna & toggle visibilitas seksi, serta pratinjau Mobile & Desktop. *(Catatan: Model `InvitationSection` tersedia di Prisma, namun builder menggunakan kolom terstruktur pada `Invitation` & `InvitationSettings`).*
- **Alur Pengguna**: Buka `/app/invitations` -> lengkapi desain, konten, dan galeri -> pratinjau -> aktifkan toggle publikasi -> bagikan `/i/[slug]`.
- **Model Database**: `InvitationTemplate`, `Invitation`, `InvitationSettings`, `InvitationMedia`, `StoredFile` *(plus `InvitationSection` di skema)*.
- **Rute Terkait**: `/app/invitations`, `/i/[slug]`, `/api/invitations`, `/api/invitations/media`, `/api/public-media/[id]`.
- **Status**: **Implemented**.

### 16. WhatsApp Distribution
- **Tujuan**: Membagikan undangan digital personal kepada tamu via WhatsApp.
- **Fungsionalitas**: 3 template pesan bawaan (Formal, Kasual, Keluarga) + buat template kustom dengan variabel (`{{guest_name}}`, `{{partner_1}}`, `{{partner_2}}`, `{{wedding_date}}`, `{{venue}}`, `{{invitation_url}}`), filter tamu belum dibagikan, antrean kirim massal WhatsApp Click-to-Chat (`wa.me` / `api.whatsapp.com`), funnel pelacakan jujur (`SHARED_BY_USER` -> `OPENED` -> `RSVP` -> `CHECKED_IN`), dan endpoint antrean WhatsApp Business Cloud API (`POST /api/whatsapp/cloud-queue`). *Catatan*: Webhook penerima callback status `DELIVERED`/`READ` (`WhatsappDeliveryEvent`) dan UI pemicu langsung endpoint Cloud API belum tersedia.
- **Alur Pengguna**: Buka `/app/invitations` tab Distribusi WhatsApp -> pilih template -> klik "Kirim via WhatsApp" per tamu atau terpilih -> WhatsApp terbuka dengan teks terisi otomatis dan status tercatat `SHARED_BY_USER`.
- **Model Database**: `InvitationMessageTemplate`, `InvitationDistributionLog`, `WhatsappMessageQueue` *(serta `WhatsappDeliveryEvent` di skema)*.
- **Rute Terkait**: `/app/invitations`, `/api/whatsapp/templates`, `/api/whatsapp/templates/[id]`, `/api/whatsapp/distribute`, `/api/whatsapp/cloud-queue`.
- **Status**: **Partially implemented** *(Click-to-Chat lengkap; Cloud API hanya outbound API tanpa webhook delivery tracking)*.

### 17. RSVP
- **Tujuan**: Menerima konfirmasi kehadiran dan doa/ucapan tamu melalui halaman undangan publik.
- **Fungsionalitas**: Form RSVP tersemat di `/i/[slug]` dan halaman khusus `/i/[slug]/rsvp`, rate-limited per IP, memvalidasi token tamu `?to=<token>` agar hanya cocok dengan `workspaceId` undangan bersangkutan, memperbarui `rsvpStatus` & `attendingCount` tamu, menampilkan buku tamu publik, dan memicu notifikasi in-app bagi pasangan.
- **Alur Pengguna**: Tamu buka `/i/[slug]?to=<token>` atau `/i/[slug]/rsvp` -> pilih Hadir/Tidak Hadir/Mungkin + tulis ucapan -> kirim -> statistik RSVP dashboard pasangan otomatis bertambah.
- **Model Database**: `RsvpResponse`, `Guest`, `GuestInvitation`, `Notification`.
- **Rute Terkait**: `/i/[slug]`, `/i/[slug]/rsvp`, `/api/public/invitations/[slug]/rsvp`.
- **Status**: **Implemented**.

### 18. QR Check-in
- **Tujuan**: Memverifikasi kehadiran tamu di lokasi acara hari-H melalui QR Code.
- **Fungsionalitas**: Pemindai kamera browser (`BarcodeDetector` API bila didukung), input kode QR/token manual, pencarian nama tamu manual sebagai cadangan, pencegahan check-in ganda (`409 Conflict` dengan waktu check-in sebelumnya), pencatatan timestamp `checkedInAt`, dan statistik check-in real-time.
- **Alur Pengguna**: Petugas/pasangan buka `/app/checkin` di ponsel -> pindai QR kartu tamu dari `/i/[slug]?to=<token>` -> status berubah `checkedIn=true`.
- **Model Database**: `Guest`, `GuestInvitation`, `ActivityLog`.
- **Rute Terkait**: `/app/checkin`, `/api/checkin`.
- **Status**: **Implemented**.

### 19. Seating Planner
- **Tujuan**: Mengatur denah meja dan penempatan kursi tamu untuk acara Akad, Resepsi, atau lainnya.
- **Fungsionalitas**: Switcher layout (`RECEPTION`, `AKAD`, `OTHER`), CRUD meja (Round, Rectangle, VIP) dengan kapasitas kursi, penempatan tamu drag-and-drop (`@dnd-kit`) maupun dropdown cepat mobile, perhitungan sisa kursi otomatis, validasi anti-overcapacity di sisi server, dan pencegahan penempatan ganda tamu pada layout yang sama.
- **Alur Pengguna**: Buka `/app/seating` -> buat meja -> seret tamu dari panel kiri ke kartu meja -> kapasitas terpantau real-time.
- **Model Database**: `SeatingTable`, `SeatingAssignment`, `Guest`.
- **Rute Terkait**: `/app/seating`, `/api/seating/tables`, `/api/seating/tables/[id]`, `/api/seating/assignments`, `/api/seating/assignments/[id]`.
- **Status**: **Implemented**.

### 20. Wedding Documents
- **Tujuan**: Membantu pasangan menyiapkan dokumen administratif pernikahan resmi Indonesia.
- **Fungsionalitas**: Checklist dapat disesuaikan untuk alur **KUA (SIMKAH)** dan **Dukcapil**, tombol muat template KUA/Dukcapil tanpa duplikasi, tracking status (`PENDING`, `IN_PROGRESS`, `UPLOADED`, `VERIFIED`), penanggung jawab, tenggat, dan unggah berkas privat (`module=DOCUMENT`).
- **Alur Pengguna**: Buka `/app/documents` -> muat checklist KUA/Dukcapil -> unggah hasil scan KTP/KK/N1-N4 -> pantau progres kelengkapan.
- **Model Database**: `WeddingDocument`, `StoredFile`.
- **Rute Terkait**: `/app/documents`, `/api/documents`, `/api/documents/[id]`, `/api/documents/workflow`.
- **Status**: **Implemented**.

### 21. Outfit Management
- **Tujuan**: Mengelola daftar busana pengantin/keluarga/pendamping beserta jadwal fitting.
- **Fungsionalitas**: Filter peran (`BRIDE`, `GROOM`, `FAMILY`, `BRIDESMAID`, `GROOMSMAN`), gaya tradisional/modern, ukuran pakaian, info penjahit, biaya estimasi/aktual, status pembayaran & pengerjaan, foto referensi, dan CRUD jadwal fitting (yang juga muncul di Kalender).
- **Alur Pengguna**: Buka `/app/outfits` -> tambah item busana -> tambahkan jadwal fitting -> pantau hingga siap pakai.
- **Model Database**: `OutfitItem`, `OutfitSchedule`, `StoredFile`.
- **Rute Terkait**: `/app/outfits`, `/api/outfits`, `/api/outfits/[id]`, `/api/outfits/[id]/schedules`.
- **Status**: **Implemented**.

### 22. Wedding Rings
- **Tujuan**: Mengelola spesifikasi, desain, dan status pemesanan cincin pernikahan.
- **Fungsionalitas**: Catat pemilik (`COUPLE`, `PARTNER_1`, `PARTNER_2`), material & jenis logam, ukuran jari, teks ukiran (*engraving*), vendor perhiasan, biaya estimasi/aktual, status beli & produksi, serta foto referensi.
- **Alur Pengguna**: Buka `/app/rings` -> tambah/edit data cincin -> perbarui status produksi hingga diterima.
- **Model Database**: `WeddingRing`, `StoredFile`.
- **Rute Terkait**: `/app/rings`, `/api/rings`, `/api/rings/[id]`.
- **Status**: **Implemented**.

### 23. Moodboard
- **Tujuan**: Papan inspirasi visual bersama pasangan untuk tema dan estetika pernikahan.
- **Fungsionalitas**: Filter kategori (`DECORATION`, `THEME`, `COLOR_PALETTE`, `OUTFIT`, `MAKEUP`, `VENUE`, `FLOWERS`), pemilih warna hex untuk palet warna, unggah foto inspirasi, tautan sumber eksternal, dan catatan.
- **Alur Pengguna**: Buka `/app/moodboard` -> tambah swatch warna atau unggah foto referensi -> filter sesuai kategori.
- **Model Database**: `MoodboardItem`, `StoredFile`.
- **Rute Terkait**: `/app/moodboard`, `/api/moodboard`, `/api/moodboard/[id]`.
- **Status**: **Implemented**.

### 24. Wedding Rundown
- **Tujuan**: Menyusun jadwal susunan acara hari-H secara terperinci.
- **Fungsionalitas**: Filter segmen (`PREPARATION`, `AKAD`, `TRADITIONAL`, `RECEPTION`, `FAMILY`), tombol muat template Akad & Resepsi, waktu mulai-selesai, lokasi, PIC, kontak vendor, status sesi, mode cetak (`window.print()`), dan ekspor PDF (`jspdf`). *(Catatan: Tabel `EventResponsibility` ada di skema Prisma namun PIC masih dikelola sebagai field teks di `RundownItem`).*
- **Alur Pengguna**: Buka `/app/rundown` -> muat template atau tambah sesi -> urut otomatis berdasarkan jam -> cetak atau ekspor PDF.
- **Model Database**: `RundownItem` *(plus `EventResponsibility` di skema)*.
- **Rute Terkait**: `/app/rundown`, `/api/rundown`, `/api/rundown/[id]`, `/api/rundown/template`.
- **Status**: **Implemented**.

### 25. Gallery
- **Tujuan**: Menyimpan album foto dan video dokumentasi privat pasangan.
- **Fungsionalitas**: Buat album kustom di samping album default (Prewedding, Persiapan & Fitting, Hari Pernikahan), unggah gambar/video privat (`module=GALLERY`), lightbox preview gambar, unduh, dan hapus media.
- **Alur Pengguna**: Buka `/app/gallery` -> pilih/buat album -> unggah foto/video -> pratinjau atau unduh.
- **Model Database**: `GalleryAlbum`, `GalleryPhoto`, `StoredFile`.
- **Rute Terkait**: `/app/gallery`, `/api/gallery/albums`, `/api/gallery/albums/[id]`, `/api/gallery/photos`, `/api/gallery/photos/[id]`.
- **Status**: **Implemented**.

### 26. Notes
- **Tujuan**: Berbagi catatan diskusi, keputusan penting, dan memantau riwayat aktivitas workspace.
- **Fungsionalitas**: Tab Catatan Bersama (CRUD, kategori `DECISION`/`FAMILY`/`VENDOR`/`IDEA`/`GENERAL`, pencarian, pin/sematkan di atas) dan tab Riwayat Aktivitas (`ActivityLog` 40 entri terbaru).
- **Alur Pengguna**: Buka `/app/notes` -> tulis catatan rapat keluarga -> sematkan catatan penting -> tinjau aktivitas pasangan di tab kedua.
- **Model Database**: `Note`, `ActivityLog`.
- **Rute Terkait**: `/app/notes`, `/api/notes`, `/api/notes/[id]`.
- **Status**: **Implemented**.

### 27. Notifications
- **Tujuan**: Pusat pengingat kejadian penting di dalam aplikasi.
- **Fungsionalitas**: Generator otomatis pengingat tugas terlambat dan pembayaran vendor jatuh tempo dalam 7 hari (`generateWorkspaceAlerts()` tanpa duplikasi), notifikasi RSVP masuk, milestone tabungan, dan undangan pasangan; filter belum dibaca, tandai satu/semua terbaca, dan hapus notifikasi. *Catatan*: Pengiriman email SMTP dan WhatsApp otomatis untuk notifikasi baru disiapkan sebagai status indikator konfigurasi.
- **Alur Pengguna**: Buka `/app/notifications` -> klik tautan menuju modul terkait atau tandai terbaca.
- **Model Database**: `Notification`, `Task`, `VendorPayment`.
- **Rute Terkait**: `/app/notifications`, `/api/notifications`, `/api/notifications/[id]`.
- **Status**: **Partially implemented** *(Notifikasi in-app & alert generator aktif penuh; pengiriman eksternal email/WA otomatis belum diimplementasikan)*.

### 28. After-Wedding Archive
- **Tujuan**: Merangkum seluruh catatan pernikahan setelah hari-H selesai menjadi arsip permanen.
- **Fungsionalitas**: Toggle status arsip (`isArchived`), ringkasan pengeluaran akhir vs anggaran, total tabungan, checklist tuntas, kehadiran tamu (RSVP & check-in), daftar vendor terlibat, cuplikan galeri, editor template ucapan terima kasih + salin/kirim WhatsApp, serta ekspor lengkap ke PDF dan JSON.
- **Alur Pengguna**: Buka `/app/after-wedding` -> tinjau ringkasan -> sesuaikan ucapan terima kasih -> ekspor laporan akhir PDF/JSON & aktifkan arsip.
- **Model Database**: `WeddingProfile`, `Budget`, `BudgetCategory`, `Transaction`, `SavingsGoal`, `Task`, `Guest`, `Vendor`, `VendorPayment`, `GalleryPhoto`.
- **Rute Terkait**: `/app/after-wedding`, `/api/after-wedding`.
- **Status**: **Implemented**.
