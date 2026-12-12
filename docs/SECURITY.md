# Dokumentasi Keamanan & Evaluasi OWASP Top 10:2025 — EverAfter

Dokumen ini memaparkan kontrol keamanan yang **benar-benar terimplementasi** di kode sumber saat ini beserta celah/gap yang ditemukan, tanpa mengklaim fitur yang belum dibangun.

---

## 1. Kontrol Keamanan yang Terimplementasi

### 1.1 Autentikasi & Keamanan Kata Sandi (`src/lib/auth.ts`)
- **Hashing Kata Sandi**: Menggunakan `bcryptjs` dengan `12` salt rounds (`hashPassword`, `verifyPassword`).
- **Token Reset & Verifikasi**: Token acak `24` byte (`crypto.randomBytes`) disimpan dalam bentuk hash HMAC-SHA256 pada tabel `auth_tokens` dengan waktu kedaluwarsa (`ttlMinutes`) dan kolom `usedAt` (sekali pakai).
- **Reset Kata Sandi**: `POST /api/auth/reset-password` membungkus pembaruan `passwordHash` dan penghapusan seluruh record `account_sessions` milik user dalam satu transaksi `prisma.$transaction`.

### 1.2 Manajemen Sesi (`src/lib/auth.ts`, `src/middleware.ts`)
- Token sesi mentah `32` byte disimpan pada cookie `everafter_session` dengan atribut:
  - `httpOnly: true`
  - `sameSite: "lax"`
  - `secure: process.env.NODE_ENV === "production"`
  - Masa berlaku `14` hari.
- Nilai yang disimpan di SQLite (`account_sessions.tokenHash`) adalah HMAC-SHA256 dari token mentah menggunakan `SESSION_SECRET`.
- `POST /api/auth/logout` menghapus baris sesi dari database dan menghapus cookie.

### 1.3 Kontrol Akses Workspace & Otorisasi
- `src/middleware.ts` melakukan redirect awal ke `/login` untuk `/app/*` dan `/onboarding/*` jika cookie `everafter_session` tidak ada.
- Otorisasi sesungguhnya dijalankan di server oleh `requireWorkspacePage()` dan `requireWorkspaceApi()` yang mengambil `workspaceId` dari `workspace_members` milik user terautentikasi—bukan dari parameter request client.
- Undangan & pembatalan partner (`POST`/`DELETE /api/workspace/invite`) dibatasi khusus role `OWNER`.
- Halaman publik `/i/[slug]` hanya memuat undangan dengan `isPublished === true`; endpoint RSVP publik memvalidasi `guestToken` harus berada di `workspaceId` undangan bersangkutan (`403` jika berbeda).

### 1.4 Validasi Input, SQL Injection, XSS & CSRF
- **Input Validation**: Seluruh API menggunakan skema `zod` (`safeParse`) dengan pembatasan tipe, panjang string, rentang angka, dan enum string.
- **SQL Injection**: Seluruh query CRUD menggunakan Prisma ORM query builder terparameterisasi. Satu-satunya `$queryRawUnsafe` di `src/lib/prisma.ts` adalah string konstan `PRAGMA ...` tanpa input pengguna.
- **XSS**: Rendering React melakukan auto-escaping secara bawaan; tidak ada penggunaan `dangerouslySetInnerHTML` atau `eval` di komponen aplikasi.
- **CSRF**: Mengandalkan `sameSite: "lax"` pada cookie sesi dan `Content-Type: application/json` pada API endpoint mutasi.

### 1.5 Rate Limiting (`src/lib/rate-limit.ts`)
- `checkRateLimit()` menerapkan sliding-window rate limiter in-memory berdasarkan IP (`x-forwarded-for` / `x-real-ip`) pada:
  - `POST /api/auth/register`: maks 10 permintaan / 15 menit
  - `POST /api/auth/login`: maks 15 permintaan / 15 menit
  - `POST /api/auth/forgot-password`: maks 8 permintaan / 15 menit
  - `POST /api/public/invitations/[slug]/rsvp`: maks 20 permintaan / 15 menit

### 1.6 Keamanan Upload File & Penyimpanan SQLite (`src/lib/storage.ts`, `deploy/nginx-everafter.conf`)
- `validateUploadFile()` memeriksa whitelist MIME (`jpeg`, `png`, `webp`, `gif`, `pdf`, `mp3`, `wav`, `ogg`, `mp4`, `webm`, `mov`) dan ukuran maksimum (5MB gambar, 10MB PDF/audio, 25MB video galeri).
- `LocalStorageProvider.resolveSafePath()` menolak `..` dan memverifikasi prefix path absolut (`path.resolve`) untuk mencegah path traversal.
- File privat (`/api/files/[id]`) diverifikasi kepemilikan `file.workspaceId === workspace.id` dan dikirim dengan header `X-Content-Type-Options: nosniff` dan `Cache-Control: private, max-age=3600`.
- `deploy/nginx-everafter.conf` memblokir akses langsung ke `*.db`, `*.sqlite`, `.env`, `/storage/`, dan `/prisma/`.

### 1.7 Penanganan Error, Secret, Logging & Backup
- Handler API menangkap `AuthError`, `AuthorizationError`, dan `FileValidationError` tanpa membocorkan stack trace ke client.
- `.gitignore` mengecualikan `.env`, `prisma/*.db*`, dan `storage/`.
- `ActivityLog` mencatat aksi penting (`CREATE`, `UPDATE`, `DELETE`, `PUBLISH`, `CHECK_IN`, `INVITE`, `PAYMENT`).
- `deploy/backup-sqlite.sh` mengenkripsi izin hasil backup dengan `chmod 600`.

---

## 2. Evaluasi OWASP Top 10:2025

| Kategori | Kontrol Terimplementasi | Bukti Kode & Tes | Kontrol yang Belum Ada (Gap) | Rekomendasi Perbaikan | Kebutuhan Uji |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A01: Broken Access Control** | Isolasi `workspaceId` server-side di seluruh API & file privat (`/api/files/[id]`), verifikasi kepemilikan FK lintas modul, cek role `OWNER` pada undangan & billing, `requireFeature` di modul premium, proteksi SSRF (`url-safety.ts` + SMTP host/IP + redirect block), proteksi open redirect (`sanitizeInternalRedirect`). | `src/lib/auth.ts`, `src/lib/url-safety.ts`, `tests/phase8-saas.test.ts`, `tests/phase11-owasp-security.test.ts`, `tests/e2e-http.test.ts` | Tidak ada RLS di level SQLite; beberapa aksi kolaborasi `PARTNER` (arsip/undangan) masih diizinkan untuk pasangan. | Pertimbangkan pembatasan tambahan role `OWNER` pada perubahan rekening hadiah digital & arsip workspace bila diperlukan. | Uji integrasi HTTP lintas 2 user & uji penetrasi IDOR sebelum go-live. |
| **A02: Security Misconfiguration** | Header keamanan di `next.config.ts` & `deploy/nginx-everafter.conf` (CSP, HSTS, X-Frame-Options: DENY, nosniff, COOP, Permissions-Policy), validasi `TRUST_PROXY`/`TRUST_CLOUDFLARE`, `poweredByHeader: false`, demo credentials tersembunyi di produksi. | `next.config.ts`, `deploy/nginx-everafter.conf`, `src/lib/rate-limit.ts`, `tests/e2e-http.test.ts` | `script-src` CSP produksi masih mengizinkan `'unsafe-inline'`; `session_duration_days` & `require_email_verification` di `/admin/settings` belum ditegakkan di runtime. | Migrasi CSP ke nonce per-request dan hubungkan toggle durasi sesi serta verifikasi email wajib ke `auth.ts`/`onboarding`. | Verifikasi header keamanan & hardening server Nginx sebelum produksi. |
| **A03: Software Supply Chain Failures** | `package-lock.json` ter-pin; `jspdf` diperbarui ke `4.2.1` (0 kerentanan CRITICAL di `npm audit`). | `package.json`, `package-lock.json` | 7 temuan `npm audit` tersisa memerlukan upgrade mayor (`prisma` 6→7, `next` 15→16, `zod` 3→4); `@whiskeysockets/baileys` masih versi `7.0.0-rc14`. | Rencanakan upgrade mayor teruji di staging & pantau rilis stabil Baileys. | Jalankan `npm audit` berkala di CI sebelum deploy. |
| **A04: Cryptographic Failures** | `bcryptjs` (12 rounds), HMAC-SHA256 token sesi/auth/OTP, AES-256-GCM untuk platform secrets, Baileys session, dan `mfaSecret` admin, penolakan `SESSION_SECRET` placeholder di produksi, backup terenkripsi AES-256-CBC PBKDF2 (`deploy/backup-sqlite.sh`). | `src/lib/auth.ts`, `src/lib/settings/crypto.ts`, `src/lib/totp.ts`, `deploy/backup-sqlite.sh`, `tests/phase9-centralized-settings.test.ts`, `tests/phase11-owasp-security.test.ts` | Fallback dev `SESSION_SECRET` tetap aktif jika `NODE_ENV !== "production"`; `WorkspaceInvitation.token` masih disimpan sebagai token acak mentah di DB. | Pastikan `NODE_ENV=production` selalu aktif dan hash token undangan workspace di masa mendatang. | Uji startup produksi & verifikasi dekripsi backup berkala. |
| **A05: Injection** | Query terparameterisasi Prisma + Zod, `isSafeClientUrl` pada seluruh field URL klien, sanitasi CSV formula (`buildSafeCsv` termasuk `|`, `\n`, `=`, `+`, `-`, `@`), validasi hex/font undangan & moodboard. | `src/lib/csv.ts`, `src/lib/url-safety.ts`, `tests/phase11-owasp-security.test.ts` | Tidak ada temuan SQLi/XSS aktif; tetap jaga konsistensi `isSafeClientUrl` untuk fitur baru. | Pertahankan linting/review pada setiap input URL atau CSV export baru. | Uji payload XSS & CSV injection pada setiap rilis. |
| **A06: Insecure Design** | Kuota tamu & penyimpanan dicek atomik di transaksi, batas ukuran CSV import, kupon 100% atomik (`maxRedemptions`), rate limiting IP + akun + resource (login, OTP, billing, upload, RSVP, WA cloud, invite), check-in & seating atomik. | `src/lib/payments/service.ts`, `src/lib/entitlements.ts`, `src/app/api/files/upload/route.ts`, `tests/phase11-owasp-security.test.ts` | Rate limiter in-memory (`rate-limit.ts`) reset saat proses restart & tidak terbagi antar-instance. | Gunakan store bersama (SQLite/Redis) bila menjalankan multi-instance. | Uji beban & konkurensi pada checkout, upload, dan RSVP. |
| **A07: Authentication Failures** | Rate limit + lockout akun independen-IP, OTP terikat ke target akun, `devResetUrl`/`verificationUrl` diblokir di produksi, TOTP replay guard & rotasi sesi saat verifikasi MFA, invalidasi `AccountSession` & `AdminSession` saat reset/ubah sandi. | `src/app/api/auth/*`, `src/app/api/admin/auth/*`, `src/lib/totp.ts`, `tests/phase11-owasp-security.test.ts` | Belum ada kode pemulihan (*recovery codes*) MFA; MFA Super Admin opsional untuk login non-secret. | Tambahkan recovery codes & pertimbangkan mewajibkan MFA untuk seluruh Super Admin di produksi. | Uji brute-force, MFA replay & pembatalan sesi di staging. |
| **A08: Software or Data Integrity Failures** | Verifikasi signature TriPay (`X-Callback-Signature`), idempotensi webhook, validasi nominal & referensi transaksi, validasi magic bytes upload & allowlist MIME per modul. | `src/lib/payments/tripay.ts`, `src/lib/payments/service.ts`, `src/lib/storage.ts`, `tests/phase8-saas.test.ts`, `tests/phase11-owasp-security.test.ts` | Belum ada pemindaian antivirus (ClamAV) untuk file upload. | Integrasikan pemindaian malware opsional untuk dokumen publik/vendor bila volume meningkat. | Uji callback TriPay tidak valid & replay duplikat. |
| **A09: Security Logging & Alerting Failures** | Logger keamanan terstruktur JSON (`security-log.ts`) dengan redaksi secret/token/OTP/email, `MessageDeliveryLog` menyamarkan subjek OTP email, `PlatformAuditLog` meredaksi metadata, serta endpoint `GET /api/health`. | `src/lib/security-log.ts`, `src/lib/admin-auth.ts`, `src/app/api/health/route.ts`, `tests/phase11-owasp-security.test.ts` | Belum ada integrasi alerting otomatis eksternal (Slack/PagerDuty/SIEM) dari log JSON PM2. | Hubungkan stdout/stderr PM2 ke log collector & alert monitor `/api/health`. | Audit log PM2 & verifikasi respons `/api/health`. |
| **A10: Mishandling of Exceptional Conditions** | Error handler terkendali tanpa stack trace ke client, validasi ukuran upload sebelum alokasi buffer penuh, transaksi atomik dengan retry SQLite, pembersihan file fisik saat `DELETE` dan `PATCH`, serta status HTTP error eksplisit saat pengiriman WA gagal. | `src/app/api/files/upload/route.ts`, `src/lib/storage.ts`, `src/lib/payments/service.ts`, `tests/phase10-whatsapp-baileys.test.ts`, `tests/phase11-owasp-security.test.ts` | Sebagian endpoint minor masih memakai `new Date(...)` tanpa penolakan tanggal tidak valid sebelum Prisma write. | Tambahkan helper validasi tanggal Zod yang konsisten pada form tanggal opsional. | Uji kondisi kegagalan jaringan eksternal & konkurensi transaksi. |

---

## Manajemen Master Encryption Key, Backup & Rotasi (Platform Secrets & Baileys Session)

### 1. Syarat Wajib Master Encryption Key
- Seluruh kredensial terenkripsi di database (`PlatformSetting.encryptedValue`, `WhatsAppGatewaySession.encryptedQr`, `WhatsAppOutboundQueue.encryptedPayload`) dan file sesi Baileys (`storage/private/whatsapp-gateway/platform-default/*.json.enc`) dienkripsi memakai **AES-256-GCM**.
- Server wajib menyediakan `TRIPAY_CONFIG_ENCRYPTION_KEY` (atau `PLATFORM_ENCRYPTION_KEY`) pada `.env` minimal **32 byte** (direkomendasikan 64 karakter hex acak hasil `openssl rand -hex 32`) dan **wajib terpisah** dari `SESSION_SECRET`.
- Tidak ada fallback ke `SESSION_SECRET` atau development secret statis. Worker WhatsApp akan berhenti saat startup bila key tidak valid.

### 2. Prosedur Backup Key & Sesi
1. Simpan salinan `TRIPAY_CONFIG_ENCRYPTION_KEY` di password manager / KMS organisasi terpisah dari repository Git dan terpisah dari backup SQLite.
2. Cadangkan database `prisma/dev.db` serta direktori sesi privat `storage/private/whatsapp-gateway/` sebelum pemeliharaan besar.

### 3. Prosedur Rotasi Master Encryption Key
1. Hentikan worker (`pm2 stop everafter-wa-gateway`) sementara jendela pemeliharaan.
2. Simpan nilai plaintext kredensial TriPay, SMTP, Storage S3, dan Integrasi yang ingin dipertahankan, atau siapkan script dekripsi menggunakan key lama sebelum mengganti `.env`.
3. Putuskan sesi WhatsApp Gateway (`DISCONNECT`) dan perbarui `TRIPAY_CONFIG_ENCRYPTION_KEY` di `.env` dengan key 64-hex baru.
4. Simpan ulang kredensial pada `/admin/settings` (termasuk MFA aktif) agar terenkripsi ulang memakai key baru.
5. Nyalakan ulang web & worker (`pm2 restart ecosystem.config.cjs`), lalu lakukan scan ulang QR WhatsApp Gateway.

### 4. Evaluasi Risiko Versi Pre-Release `@whiskeysockets/baileys@7.0.0-rc14`
- Versi `@whiskeysockets/baileys` dipin eksak pada `7.0.0-rc14` (tanpa caret `^`) agar tidak terjadi perubahan protokol tak terduga saat `npm install`.
- Karena masih berstatus Release Candidate (`-rc14`), wajib dilakukan soak test koneksi & pengiriman pesan nyata pada lingkungan staging/VPS sebelum roll-out penuh, serta memantau rilis stabil resmi dari `@whiskeysockets/baileys`.

