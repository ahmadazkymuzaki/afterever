# Changelog

Seluruh perubahan penting pada proyek **EverAfter — Your Wedding, Beautifully Planned** dicatat dalam file ini.

Format mengacu pada [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan penomoran versi mengacu pada [Semantic Versioning](https://semver.org/).

## [1.0.0] — Rilis Pengembangan Awal (Baseline Terverifikasi)

### Ditambahkan
- **Fondasi & Database (`prisma/schema.prisma`, `prisma/migrations/20261130154859_init/`, `prisma/seed.ts`)**:
  - Konfigurasi Next.js `15.5.29` App Router, React `19.1.10`, TypeScript `5.8.3`, dan Tailwind CSS `v4`.
  - Skema Prisma SQLite dengan 54 model UUID ternormalisasi, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, dan `PRAGMA busy_timeout = 5000`.
  - Seed idempoten untuk 4 template undangan digital dan akun demo pasangan (`ahmad@everafter.id` & `nadia@everafter.id`).
- **Desain Sistem & Website Publik**:
  - 19 komponen UI reusable di `src/components/ui/` dengan tema minimalis ivory/beige/sage green.
  - Halaman publik `/`, `/features`, `/about`, dan `/faq`.
- **Autentikasi, Onboarding & Kolaborasi Pasangan**:
  - API & halaman registrasi, login, logout, verifikasi email token, lupa & reset kata sandi (dengan invalidasi sesi lama).
  - Wizard onboarding 4 langkah (`/onboarding`) yang menghasilkan workspace, 22 kategori tugas, tugas rekomendasi, 18 kategori anggaran IDR, target tabungan, checklist dokumen KUA/Dukcapil, dan template pesan WhatsApp secara transaksional.
  - Undangan partner via email (`/invite/[token]`), manajemen profil pernikahan (`/app/wedding-profile`), dan pengaturan akun (`/app/settings`).
- **Modul Perencanaan & Keuangan Terintegrasi**:
  - Dashboard (`/app/dashboard`) dengan live countdown dan grafik Recharts.
  - Checklist (`/app/checklist`) dengan tampilan Daftar, Kanban drag-and-drop (`@dnd-kit`), dan Kalender.
  - Timeline (`/app/timeline`) & Kalender bulanan/mingguan (`/app/calendar`).
  - Budget Planner (`/app/budget`) dengan nominal integer IDR, ekspor CSV & PDF (`jspdf`), peringatan over-budget, serta sinkronisasi transaksi anti-duplikasi (`src/lib/finance-sync.ts`).
  - Savings Planner (`/app/savings`), Mahar (`/app/mahar`), Seserahan (`/app/seserahan`), dan Vendor Privat (`/app/vendors`).
- **Undangan Digital, Tamu, Hari-H & Arsip**:
  - Builder undangan digital (`/app/invitations`), halaman publik `/i/[slug]` & `/i/[slug]/rsvp`, dan distribusi WhatsApp Click-to-Chat.
  - Manajemen tamu & impor/ekspor CSV (`/app/guests`), QR Code Check-in mobile-friendly (`/app/checkin`), dan Seating Planner drag-and-drop (`/app/seating`).
  - Dokumen nikah KUA/Dukcapil (`/app/documents`), Busana & Fitting (`/app/outfits`), Cincin Nikah (`/app/rings`), Moodboard (`/app/moodboard`), Rundown Hari-H + ekspor PDF (`/app/rundown`), Galeri privat (`/app/gallery`), Catatan & log aktivitas (`/app/notes`), Pusat Notifikasi pintar (`/app/notifications`), dan Arsip Pasca-Nikah (`/app/after-wedding`).
- **Penyimpanan File, Pengujian, Deployment & Dokumentasi**:
  - Storage lokal privat/publik (`src/lib/storage.ts`) dengan validasi MIME dan batas ukuran.
  - 5 suite pengujian otomatis (`tests/phase1-2.test.ts`, `phase3-4`, `phase5`, `phase6-7`, `e2e-http`, dan `run-all.ts`).
  - Konfigurasi deployment Ubuntu (`deploy/ecosystem.config.cjs`, `deploy/nginx-everafter.conf`, `deploy/backup-sqlite.sh`).
  - Dokumentasi lengkap di root dan direktori `docs/`.
