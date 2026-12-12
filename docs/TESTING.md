# Dokumentasi Pengujian (Testing) — EverAfter

Dokumen ini menjelaskan arsitektur pengujian aktual pada direktori `tests/`, cakupan modul yang diuji, serta hasil eksekusi yang telah dijalankan.

---

## 1. Framework & Struktur Direktori Pengujian

Proyek menggunakan runner TypeScript ringan berbasis **`tsx`** dan modul standar Node.js **`node:assert/strict`** (tanpa framework tambahan seperti Jest/Vitest/Playwright).

```text
tests/
├── run-all.ts           # Test runner utama (`npm run test`)
├── phase1-2.test.ts     # Fondasi SQLite, Auth, Onboarding, Partner Invite & Storage
├── phase3-4.test.ts     # Checklist, Event, Budget IDR, Savings, Mahar & Seserahan Sync
├── phase5.test.ts       # Vendor Sync, Guest QR, WhatsApp, Isolasi Undangan & QR Check-in
├── phase6-7.test.ts     # Seating Overcapacity, Dukcapil, Outfits, Rings, Moodboard, Rundown, Gallery, Notes, Archive
└── e2e-http.test.ts     # Live HTTP E2E terhadap production server Next.js (`next start`)
```

> **Catatan Cakupan (*Coverage*)**: Pengujian berfokus pada pengujian integrasi database nyata, aturan bisnis finansial, isolasi multi-tenant, serta pengujian HTTP End-to-End penuh. Alat pengukur *line/branch coverage* persentase (seperti `c8` atau `vitest --coverage`) belum dikonfigurasi di `package.json`.

---

## 2. Perintah Eksekusi Pengujian

```bash
# 1. Validasi tipe TypeScript
npm run typecheck

# 2. Build produksi (wajib sebelum menjalankan e2e-http.test.ts)
npm run build

# 3. Jalankan seluruh 5 suite pengujian
npm run test
```

*(Pada Windows PowerShell dengan ExecutionPolicy terbatas, gunakan `npm.cmd run typecheck`, `npm.cmd run build`, dan `npm.cmd run test`. Untuk menjalankan satu suite saja: `npx.cmd tsx tests/phase5.test.ts`.)*

---

## 3. Rincian Cakupan Tiap Suite

### 3.1 `tests/phase1-2.test.ts` — Fondasi, Autentikasi & Isolasi Workspace
- **Database Tests**: Verifikasi SQLite `PRAGMA foreign_keys = 1` dan `PRAGMA journal_mode = wal`, serta keberadaan workspace demo hasil seed (`ahmad-nadia` dengan 2 member).
- **Authentication Tests**: Verifikasi hashing & pencocokan `bcryptjs`, resolusi user dari token sesi database, single-use `PASSWORD_RESET` token, serta invalidasi seluruh sesi lama setelah reset password.
- **Onboarding & Transaction Tests**: Verifikasi `createWorkspaceWithDefaults()` menghasilkan 22 kategori checklist, >=15 tugas rekomendasi, >=4 milestone, 18 kategori budget, dokumen KUA, dan 3 template pesan WhatsApp.
- **Authorization & Workspace Isolation Tests**: Verifikasi penerimaan undangan partner (`PARTNER`) dan penolakan `AuthorizationError (403)` bagi user luar via `assertWorkspaceAccess()`.
- **File Upload Security Tests**: Verifikasi penerimaan PNG/PDF valid dan penolakan MIME `.exe` (`application/x-msdownload`) serta gambar melebihi batas 5MB (`FileValidationError`).

### 3.2 `tests/phase3-4.test.ts` — Perencanaan & Perhitungan Keuangan
- **Checklist & Calendar Tests**: Verifikasi CRUD kategori & tugas, penetapan `completedAt` saat `DONE`, serta CRUD `WeddingEvent`.
- **Financial Calculation Tests**: Verifikasi nominal `Int` IDR pada transaksi budget dan perhitungan agregasi transaksional `SavingsGoal.currentAmount` saat tambah maupun hapus setoran.
- **Cross-Module Budget Sync Tests**: Verifikasi sinkronisasi `MAHAR` dan `SESERAHAN` melalui `syncModuleTransaction()` tidak membuat transaksi duplikat saat dipanggil berulang, memperbarui nominal transaksi yang sama, dan menghapus transaksi saat `removeModuleTransaction()` dipanggil.

### 3.3 `tests/phase5.test.ts` — Vendor, Tamu, Undangan, WhatsApp & Check-in
- **Vendor Sync Tests**: CRUD vendor, sinkronisasi pembayaran `DP` ke `transactions`, dan pembersihan transaksi tertaut saat vendor dihapus.
- **Guest & Token Tests**: Pembuatan tamu beserta `GuestInvitation` (`token` & `qrPayload` unik).
- **WhatsApp Distribution Tests**: Substitusi variabel template (`{{guest_name}}`, `{{partner_1}}`, `{{partner_2}}`, `{{venue}}`, `{{invitation_url}}`), generasi tautan `https://wa.me/62...`, dan pencatatan jujur `InvitationDistributionLog` (`SHARED_BY_USER`).
- **Digital Invitation Isolation Tests**: Memastikan draft dimulai `isPublished: false` dan token tamu workspace lain tidak pernah cocok pada query workspace tujuan.
- **QR Check-in Tests**: Check-in pertama berhasil, dan check-in kedua dicegah (`count === 0` untuk update bersyarat `checkedIn: false`).

### 3.4 `tests/phase6-7.test.ts` — Hari-H & Pasca-Nikah
- **Seating Tests**: Penempatan tamu pada meja dan verifikasi deteksi over-capacity (`used + seatCount > capacity`).
- **Documents, Outfits, Rings, Moodboard & Rundown Tests**: Verifikasi dokumen Dukcapil, busana + jadwal fitting, ukiran cincin, warna moodboard, dan rundown.
- **Gallery, Notes, Notifications & Archive Tests**: Verifikasi album & foto galeri, pinned note, tanda baca semua notifikasi (`unread === 0`), serta pengarsipan pasca-nikah.

### 3.5 `tests/e2e-http.test.ts` — Uji HTTP Live End-to-End (`next start` pada port `3105`)
- **Public Routes**: HTTP `200` pada `/`, `/features`, `/about`, `/faq`, `/login`, `/register`, `/i/ahmad-nadia`, dan `/i/ahmad-nadia/rsvp`.
- **Security Leak Check**: HTML `/i/ahmad-nadia` diverifikasi tidak mengandung `passwordHash`, `SIMKAH`, maupun nominal budget privat.
- **Auth Guard Check**: `GET /api/budget` tanpa cookie mengembalikan `401`; `GET /app/dashboard` tanpa cookie mengembalikan `307` ke `/login`.
- **Login & Authenticated Access**: `POST /api/auth/login` mengembalikan cookie `everafter_session`; selanjutnya **32 endpoint halaman `/app/*` & `/api/*`** terautentikasi mengembalikan HTTP `200`.
- **Public RSVP & Logout**: `POST /api/public/invitations/ahmad-nadia/rsvp` mengembalikan `201` (lalu dibersihkan dari DB); `POST /api/auth/logout` mencabut sesi sehingga `GET /api/budget` berikutnya mengembalikan `401`.

---

## 4. Ringkasan Hasil Eksekusi Terakhir

Pada verifikasi terakhir (`npm.cmd run typecheck`, `npm.cmd run build`, dan `npm.cmd run test`):
- `tsc --noEmit`: **Lulus** (exit code `0`).
- `next build`: **Lulus** (85 rute terkompilasi, exit code `0`).
- `tests/run-all.ts`: **Seluruh 5 suite LULUS** (`phase1-2`, `phase3-4`, `phase5`, `phase6-7`, `e2e-http`, exit code `0`).
