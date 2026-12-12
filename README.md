# EverAfter — Your Wedding, Beautifully Planned

**EverAfter** adalah platform SaaS perencanaan pernikahan privat (*all-in-one*) yang dirancang khusus untuk pasangan calon pengantin di Indonesia. Aplikasi ini menyatukan seluruh alur persiapan pernikahan—mulai dari perencanaan awal, pengelolaan anggaran Rupiah (IDR), tabungan berdua, mahar, seserahan, vendor privat, dokumen resmi KUA/Dukcapil, undangan digital, distribusi WhatsApp, RSVP, QR check-in tamu, denah tempat duduk, hingga arsip pasca-nikah—dalam satu workspace privat yang dapat dikelola bersama oleh kedua mempelai menggunakan akun masing-masing.

---

## Daftar Isi

1. [Nama & Identitas Proyek](#1-nama--identitas-proyek)
2. [Deskripsi Proyek](#2-deskripsi-proyek)
3. [Visi Produk](#3-visi-produk)
4. [Tujuan Utama](#4-tujuan-utama)
5. [Target Pengguna](#5-target-pengguna)
6. [Fitur Utama](#6-fitur-utama)
7. [Technology Stack](#7-technology-stack)
8. [Ringkasan Arsitektur Sistem](#8-ringkasan-arsitektur-sistem)
9. [Struktur Direktori Proyek](#9-struktur-direktori-proyek)
10. [Ringkasan Database](#10-ringkasan-database)
11. [Persyaratan Instalasi](#11-persyaratan-instalasi)
12. [Setup Pengembangan Lokal](#12-setup-pengembangan-lokal)
13. [Konfigurasi Environment](#13-konfigurasi-environment)
14. [Inisialisasi Database](#14-inisialisasi-database)
15. [Perintah Migrasi Database](#15-perintah-migrasi-database)
16. [Instruksi Seed Data & Akun Demo](#16-instruksi-seed-data--akun-demo)
17. [Cara Menjalankan Aplikasi](#17-cara-menjalankan-aplikasi)
18. [Build untuk Produksi](#18-build-untuk-produksi)
19. [Instruksi Pengujian (Testing)](#19-instruksi-pengujian-testing)
20. [Ringkasan Deployment](#20-ringkasan-deployment)
21. [Backup dan Recovery](#21-backup-dan-recovery)
22. [Ringkasan Keamanan](#22-ringkasan-keamanan)
23. [Troubleshooting](#23-troubleshooting)
24. [Roadmap Pengembangan](#24-roadmap-pengembangan)
25. [Panduan Kontribusi](#25-panduan-kontribusi)

---

## 1. Nama & Identitas Proyek

- **Nama Produk**: EverAfter
- **Tagline**: *Your Wedding, Beautifully Planned.*
- **Versi Aplikasi**: `1.0.0` (sesuai `package.json`)
- **Pasar & Lokalisasi**: Indonesia (`id-ID`, Bahasa Indonesia, mata uang IDR, zona waktu `Asia/Jakarta` / WIB)

## 2. Deskripsi Proyek

EverAfter merupakan aplikasi web multi-tenant berbasis Next.js App Router dengan persistensi database SQLite melalui Prisma ORM. Berbeda dari marketplace vendor atau portal Wedding Organizer (WO), EverAfter berfokus sepenuhnya sebagai **ruang kerja privat pasangan (*couple workspace*)** tempat dua calon pengantin berkolaborasi mencatat, menghitung, dan memantau seluruh persiapan pernikahan mereka dari awal hingga pasca-acara.

## 3. Visi Produk

Menghadirkan satu ruang digital yang tenang, terstruktur, elegan, dan aman bagi pasangan calon pengantin di Indonesia agar terbebas dari spreadsheet yang terpisah-pisah dan dapat menikmati proses persiapan pernikahan bersama.

## 4. Tujuan Utama

1. Menyediakan **kolaborasi dua akun** (`OWNER` & `PARTNER`) dalam satu workspace terisolasi.
2. Menyelaraskan **modul keuangan** (Budget, Tabungan, Mahar, Seserahan, Vendor) dengan nominal bilangan bulat Rupiah (`Int` IDR) dan pencegahan duplikasi transaksi lintas modul.
3. Mendukung konteks pernikahan Indonesia secara nyata: checklist **KUA (SIMKAH) & Dukcapil**, manajemen **Mahar & Seserahan**, undangan digital personal (`/i/[slug]`), distribusi **WhatsApp Click-to-Chat**, **RSVP**, dan **QR Check-in**.
4. Menyediakan fondasi teknis yang siap dideploy di server Ubuntu dengan SQLite WAL mode serta siap dimigrasikan ke MySQL/PostgreSQL di masa depan melalui Prisma ORM.

## 5. Target Pengguna

- **Calon Pengantin (Pasangan)**: Dua individu yang mempersiapkan pernikahan bersama, baik dengan alur pencatatan KUA (Muslim) maupun Disdukcapil (Non-Muslim) atau adat lainnya.
- **Tamu Undangan (Publik)**: Mengakses halaman undangan digital terpublikasi (`/i/[slug]`), melakukan konfirmasi RSVP (`/i/[slug]/rsvp`), menulis buku tamu, dan menerima kartu QR check-in personal.

## 6. Fitur Utama

- **Website Publik**: Landing page interaktif, halaman fitur (`/features`), tentang (`/about`), dan FAQ (`/faq`).
- **Autentikasi & Onboarding**: Registrasi, login, logout, verifikasi email token, reset kata sandi, wizard onboarding 4 langkah, dan undangan pasangan via email (`/invite/[token]`).
- **Dashboard & Perencanaan**: Dashboard KPI + grafik Recharts + countdown real-time, Checklist (Daftar, Kanban drag-and-drop `@dnd-kit`, Kalender), Timeline, dan Kalender bulanan/mingguan.
- **Keuangan & Tradisi**: Budget Planner (18 kategori, ekspor CSV/PDF), Tabungan Berdua, Mahar / Mas Kawin, Seserahan / Hantaran, serta Vendor Privat (termin DP/cicilan & kontrak privat).
- **Tamu & Undangan**: Manajemen Tamu (impor/ekspor CSV, grup keluarga, QR per tamu), Digital Invitation Builder (4 template, galeri, musik, amplop digital/QRIS), Distribusi WhatsApp Click-to-Chat, QR Check-in mobile-friendly, dan Seating Planner drag-and-drop.
- **Hari-H & Pasca-Nikah**: Dokumen KUA/Dukcapil privat, Busana & jadwal fitting, Cincin nikah, Moodboard, Rundown PDF, Galeri album foto/video privat, Catatan & Log Aktivitas, Pusat Notifikasi pintar, dan Arsip Pasca-Nikah.

Detail lengkap status tiap modul tersedia di [docs/FEATURES.md](docs/FEATURES.md), dan arsitektur komersial SaaS, billing, payment gateway, serta Super Admin tersedia di [docs/SAAS.md](docs/SAAS.md).

## 7. Technology Stack

Berdasarkan `package.json` aktual:

| Lapisan | Teknologi & Versi |
| :--- | :--- |
| **Framework & Runtime** | Next.js `15.5.29` (App Router), React `19.1.10`, TypeScript `5.8.3` |
| **Styling & UI** | Tailwind CSS `^4.1.4` (`@tailwindcss/postcss`), `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `framer-motion`, `sonner` |
| **Form & Validasi** | `react-hook-form`, `@hookform/resolvers`, `zod` `3.24.4` |
| **Visualisasi, DnD, QR, PDF** | `recharts` `^2.15.3`, `@dnd-kit/core`, `@dnd-kit/sortable`, `qrcode`, `jspdf`, `date-fns` |
| **Database & ORM** | SQLite (WAL mode) + Prisma ORM `6.19.3` (`prisma` & `@prisma/client`) |
| **Keamanan & Autentikasi** | Sesi berbasis database + cookie `HttpOnly` HMAC-SHA256, `bcryptjs` (12 rounds), in-memory rate limiter |
| **Tooling & Testing** | `tsx`, `node:assert/strict`, ESLint (`next lint`) |

## 8. Ringkasan Arsitektur Sistem

Aplikasi berjalan sebagai monolith terstruktur di atas **Next.js App Router**:

- **Presentation & Routing (`src/app/`)**: Memisahkan rute publik (`(public)/`, `i/[slug]`), autentikasi/onboarding (`login`, `register`, `onboarding`, `invite/[token]`), dan ruang privat (`app/*`). Halaman privat memuat data awal melalui React Server Components yang memanggil `requireWorkspacePage()`.
- **API Layer (`src/app/api/`)**: 78 Route Handler menangani seluruh operasi mutasi dan kueri JSON dengan validasi Zod dan otorisasi `requireWorkspaceApi()` (catatan: proyek ini tidak menggunakan Next.js Server Actions `"use server"`).
- **Domain & Core Library (`src/lib/`)**: Berisi singleton Prisma dengan inisialisasi PRAGMA SQLite, otentikasi & kontrol akses workspace, sinkronisasi transaksi lintas modul anti-duplikasi (`finance-sync.ts`), generator default onboarding, abstaksi storage lokal (`storage.ts`), utilitas WhatsApp, rate limiter, dan generator notifikasi.

Detail diagram dan alur teknis lengkap ada di [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 9. Struktur Direktori Proyek

Struktur direktori aktual yang ada di repositori:

```text
d:\PROJECT WEDDING\
├── deploy/                      # Konfigurasi produksi Ubuntu (PM2, Nginx, skrip backup SQLite)
│   ├── backup-sqlite.sh
│   ├── ecosystem.config.cjs
│   └── nginx-everafter.conf
├── docs/                        # Dokumentasi teknis proyek
├── prisma/                      # Skema database, migrasi SQLite, seed script, & dev.db lokal
│   ├── migrations/
│   │   └── 20261130154859_init/
│   ├── schema.prisma
│   └── seed.ts
├── src/
│   ├── app/                     # Next.js App Router pages & API route handlers
│   │   ├── (public)/            # Landing page, /features, /about, /faq
│   │   ├── api/                 # 78 REST-like API route handlers
│   │   ├── app/                 # 24 halaman aplikasi privat (/app/*)
│   │   ├── i/[slug]/            # Undangan digital publik & RSVP
│   │   ├── invite/[token]/      # Halaman penerimaan undangan partner
│   │   ├── login/, register/, forgot-password/, reset-password/, verify-email/
│   │   └── onboarding/          # Wizard onboarding pasangan 4 langkah
│   ├── components/
│   │   ├── app/                 # Komponen interaktif modul aplikasi (/app/*)
│   │   ├── auth/                # Shell UI halaman autentikasi
│   │   ├── public/              # Komponen halaman publik & renderer undangan /i/[slug]
│   │   └── ui/                  # 19 komponen desain sistem reusable
│   ├── lib/                     # Utilitas inti, auth, prisma, storage, finance-sync, alerts
│   └── middleware.ts            # Proteksi redirect rute /app/* dan /onboarding
├── tests/                       # 5 suite pengujian otomatis & runner (`run-all.ts`)
├── .env.example                 # Template variabel environment tanpa rahasia
├── .gitignore                   # Mengecualikan node_modules, .next, .env, *.db*, storage/
├── CHANGELOG.md                 # Catatan rilis proyek
├── next.config.ts               # Konfigurasi Next.js (`images.unoptimized: true`)
├── package.json                 # Dependensi & skrip npm
├── postcss.config.mjs           # Plugin `@tailwindcss/postcss`
└── tsconfig.json                # Konfigurasi TypeScript strict + alias `@/*`
```

> Catatan: Direktori `storage/` dibuat otomatis saat pengguna mengunggah file pertama kali (dan diabaikan oleh `.gitignore`). Proyek tidak memiliki folder `src/services/`; logika domain ditempatkan di `src/lib/`.

## 10. Ringkasan Database

- **Engine**: SQLite (file lokal `prisma/dev.db` saat development) dengan `PRAGMA foreign_keys = ON;`, `PRAGMA journal_mode = WAL;`, `PRAGMA synchronous = NORMAL;`, dan `PRAGMA busy_timeout = 5000;`.
- **Jumlah Model**: **54 model Prisma** menggunakan primary key UUID (`@id @default(uuid())`) dan penamaan tabel `snake_case`.
- **Isolasi Multi-Tenant**: Seluruh tabel data pernikahan privat membawa `workspace_id` yang berelasi ke `wedding_workspaces` (`onDelete: Cascade`).
- **Integritas Keuangan**: Seluruh nominal IDR disimpan sebagai `Int` (Rupiah bulat), dan `transactions` memiliki constraint `@@unique([workspaceId, sourceModule, sourceItemId])` untuk mencegah duplikasi transaksi dari modul Mahar, Seserahan, dan Vendor.

Skema lengkap, relasi, dan ER diagram didokumentasikan di [docs/DATABASE.md](docs/DATABASE.md).

## 11. Persyaratan Instalasi

- **Node.js**: v20 LTS atau v22/v24 LTS (teruji pada `v24.14.0`)
- **npm**: v10+ (teruji pada `11.14.1`)
- **OS**: Windows, macOS, atau Linux (Ubuntu 22.04/24.04 untuk produksi)
- **Tools Tambahan Produksi**: `sqlite3` CLI, `pm2`, `nginx`, `certbot`

## 12. Setup Pengembangan Lokal

```bash
git clone <repository-url> everafter
cd everafter
npm install
cp .env.example .env
```

> **Catatan Windows PowerShell**: Jika sistem memblokir eksekusi skrip `.ps1` (`ExecutionPolicy`), gunakan `npm.cmd` dan `npx.cmd` sebagai pengganti `npm` dan `npx`.

## 13. Konfigurasi Environment

Edit `.env` sesuai kebutuhan lokal (template lengkap di `.env.example`):

- `DATABASE_URL="file:./dev.db"`
- `APP_URL="http://localhost:3000"`
- `SESSION_SECRET` — ubah menjadi string acak panjang di produksi.
- `STORAGE_ROOT="./storage"`

Jangan pernah membagikan atau melakukan commit file `.env`.

## 14. Inisialisasi Database

```bash
npx prisma generate
npx prisma migrate dev --name init
```

Untuk memeriksa skema tanpa migrasi:

```bash
npx prisma validate
```

## 15. Perintah Migrasi Database

Skrip yang tersedia di `package.json`:

- `npm run db:generate` (`prisma generate`) — Generate Prisma Client.
- `npm run db:migrate` (`prisma migrate dev`) — Buat dan terapkan migrasi saat pengembangan.
- `npm run db:deploy` (`prisma migrate deploy`) — Terapkan migrasi di server produksi.
- `npm run db:studio` (`prisma studio`) — Buka GUI inspeksi SQLite Prisma Studio.

## 16. Instruksi Seed Data & Akun Demo

Jalankan seed idempoten (`prisma/seed.ts`):

```bash
npm run db:seed
```

Data demo yang dihasilkan:
- **4 Template Undangan**: `classic-ivory`, `sage-botanical`, `modern-editorial`, `javanese-heritage`.
- **Akun Demo Owner**: `ahmad@everafter.id` / `Password123!`
- **Akun Demo Partner**: `nadia@everafter.id` / `Password123!`
- **Workspace Demo**: `Pernikahan Ahmad & Nadia` lengkap dengan checklist, budget Rp 180.000.000, tabungan Rp 95.000.000, mahar, seserahan, vendor, tamu, dokumen KUA, rundown, dan undangan publik `/i/ahmad-nadia`.

## 17. Cara Menjalankan Aplikasi

Mode pengembangan (*hot-reload*):

```bash
npm run dev
```

Buka `http://localhost:3000`.

## 18. Build untuk Produksi

```bash
npm run typecheck
npm run build
npm run start
```

Server produksi berjalan pada port `3000` (atau sesuai flag `-p`).

## 19. Instruksi Pengujian (Testing)

```bash
npm run typecheck
npm run build
npm run test
```

`npm run test` menjalankan `tsx tests/run-all.ts` yang mengeksekusi 5 suite pengujian: `phase1-2`, `phase3-4`, `phase5`, `phase6-7`, dan `e2e-http`. Rincian pengujian tersedia di [docs/TESTING.md](docs/TESTING.md).

## 20. Ringkasan Deployment

Produksi direkomendasikan di **Ubuntu Server** menggunakan:
1. Disk persisten lokal untuk SQLite (`/var/lib/everafter/data/everafter.db`) dan storage (`/var/lib/everafter/storage`).
2. **PM2** dalam mode `fork` 1 instance (`deploy/ecosystem.config.cjs`).
3. **Nginx** sebagai reverse proxy + blokir akses `.db`/`.env`/`/storage/` (`deploy/nginx-everafter.conf`).
4. **Let's Encrypt (Certbot)** untuk SSL HTTPS.

Panduan langkah demi langkah tersedia di [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## 21. Backup dan Recovery

Gunakan skrip `deploy/backup-sqlite.sh` yang memanfaatkan perintah `sqlite3 .backup` (aman saat mode WAL aktif), memverifikasi hasil dengan `PRAGMA integrity_check;`, mengarsipkan folder `storage`, dan merotasi backup 14 hari. Prosedur lengkap pemulihan dan migrasi ke MySQL/PostgreSQL ada di [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) dan [docs/DATABASE.md](docs/DATABASE.md).

## 22. Ringkasan Keamanan

- Kata sandi di-hash menggunakan `bcryptjs` (12 salt rounds).
- Sesi dikelola di database (`account_sessions`) dengan token acak 32-byte yang di-HMAC-SHA256 dan disimpan pada cookie `HttpOnly`, `SameSite=Lax`.
- Seluruh API privat memverifikasi sesi dan keanggotaan workspace di sisi server (`requireWorkspaceApi()`), tidak pernah mempercayai `workspaceId` dari request client.
- Validasi input menggunakan Zod; file upload divalidasi tipe MIME dan batas ukuran.
- Evaluasi keamanan lengkap terhadap **OWASP Top 10:2025** beserta temuan gap yang masih ada didokumentasikan secara transparan di [docs/SECURITY.md](docs/SECURITY.md).

## 23. Troubleshooting

- **`npm.ps1 cannot be loaded` di Windows PowerShell**: Gunakan `npm.cmd` dan `npx.cmd`.
- **`database is locked` pada SQLite**: Pastikan hanya satu proses aplikasi yang menulis ke file SQLite di produksi (`instances: 1` pada PM2) dan jangan membuka file `.db` secara bersamaan dengan proses yang menahan lock transaksi lama. `src/lib/prisma.ts` sudah menyetel `PRAGMA busy_timeout = 5000;`.
- **Link verifikasi/reset password tidak terkirim ke email**: Pengiriman email SMTP belum diimplementasikan (`SMTP_HOST` hanya menjadi indikator). Saat `SMTP_HOST` kosong, tautan verifikasi/reset ditampilkan langsung di UI mode pengembangan.
- **Gambar undangan tidak muncul di `/i/[slug]`**: Pastikan gambar diunggah dengan opsi publik (`isPublic=true`, sehingga URL berupa `/api/public-media/[id]`), bukan `/api/files/[id]` yang membutuhkan sesi login.

## 24. Roadmap Pengembangan

Status fitur saat ini (`v1.0.0`):
- **Sudah Diimplementasikan**: Seluruh 24 halaman modul aplikasi privat, website publik, autentikasi email/password, kolaborasi partner, undangan publik `/i/[slug]`, WhatsApp Click-to-Chat, RSVP, QR Check-in, file storage lokal, serta 5 suite pengujian otomatis.
- **Implementasi Parsial / Disiapkan di Skema**: Integrasi WhatsApp Business Cloud API outbound (membutuhkan webhook delivery event untuk status `DELIVERED`/`READ`), serta tabel skema `TaskComment`, `InvitationSection`, dan `EventResponsibility` yang belum memiliki UI/API khusus.
- **Direncanakan (Belum Diimplementasikan)**: Pengiriman email SMTP aktual (Nodemailer), login Google OAuth, provider storage S3-compatible, pembersihan file fisik otomatis saat record dihapus, dan rate limiting berbasis Redis untuk multi-node.

## 25. Panduan Kontribusi

1. Buat branch baru dari `main` (`feat/nama-fitur` atau `fix/nama-bug`).
2. Pastikan setiap perubahan skema diikuti migrasi Prisma (`npm run db:migrate`) dan validasi Zod di API handler.
3. Jaga isolasi workspace: setiap query tabel privat harus menyaring `workspaceId` milik pengguna terautentikasi.
4. Jalankan `npm run typecheck`, `npm run lint`, `npm run build`, dan `npm run test` sebelum membuat Pull Request.
5. Dokumentasikan perubahan penting pada `CHANGELOG.md` dan dokumen di folder `docs/`.

---

Indeks dokumentasi lengkap: [docs/README.md](docs/README.md)
