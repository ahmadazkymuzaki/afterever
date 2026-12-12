# Panduan Instalasi Lokal — EverAfter

Panduan ini disusun sesuai konfigurasi aktual `package.json`, `prisma/schema.prisma`, dan `.env.example`.

## 1. Prasyarat Sistem

- **Node.js**: v20 LTS, v22 LTS, atau v24 LTS (lingkungan teruji menggunakan `v24.14.0`).
- **npm**: v10+ (lingkungan teruji menggunakan `11.14.1`).
- **Git**: untuk kloning repositori.

> **Catatan Windows PowerShell**: Jika PowerShell menolak `npm` / `npx` karena `ExecutionPolicy`, gunakan `npm.cmd` dan `npx.cmd` pada setiap perintah.

## 2. Kloning & Instalasi Dependensi

```bash
git clone <url-repositori> everafter
cd everafter
npm install
```

Dependensi utama yang dipasang mencakup Next.js `15.5.29`, React `19.1.10`, Prisma `6.19.3`, Tailwind CSS `v4`, `bcryptjs`, `zod 3.24.4`, `recharts`, `@dnd-kit`, `qrcode`, dan `jspdf`.

## 3. Konfigurasi Environment (`.env`)

Salin `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Isi variabel minimum untuk pengembangan lokal:

```env
DATABASE_URL="file:./dev.db"
APP_URL="http://localhost:3000"
SESSION_SECRET="ganti-dengan-string-acak-minimal-64-karakter"
STORAGE_ROOT="./storage"
```

Variabel `SMTP_*`, `GOOGLE_CLIENT_*`, dan `WHATSAPP_CLOUD_*` dapat dibiarkan kosong saat pengembangan lokal.

## 4. Konfigurasi SQLite & Inisialisasi Prisma

EverAfter menggunakan SQLite dengan Prisma ORM `6.19.3`. Pengaturan runtime (`PRAGMA foreign_keys = ON;`, `PRAGMA journal_mode = WAL;`, `PRAGMA busy_timeout = 5000;`) diterapkan otomatis oleh `src/lib/prisma.ts`.

Jalankan perintah berikut untuk generate client dan menerapkan migrasi database:

```bash
npm run db:generate
npm run db:migrate
```

*(Skrip di atas memetakan `prisma generate` dan `prisma migrate dev` sesuai `package.json`.)*

## 5. Seed Data Awal

Isi data template undangan dan akun demo pasangan dengan:

```bash
npm run db:seed
```

Seed bersifat **idempoten** (aman dijalankan ulang) dan membuat:
- 4 template undangan digital (`classic-ivory`, `sage-botanical`, `modern-editorial`, `javanese-heritage`).
- Workspace demo `ahmad-nadia` dengan akun `ahmad@everafter.id` (Owner) dan `nadia@everafter.id` (Partner), kata sandi `Password123!`.

## 6. Menjalankan Development Server

```bash
npm run dev
```

Akses aplikasi melalui `http://localhost:3000`. Untuk melihat isi database SQLite secara visual:

```bash
npm run db:studio
```

## 7. Build & Menjalankan Mode Produksi Lokal

```bash
npm run typecheck
npm run build
npm run start
```

Server produksi berjalan pada `http://localhost:3000`.
