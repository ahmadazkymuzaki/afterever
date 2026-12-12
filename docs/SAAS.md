# Arsitektur Multi-Tenant Commercial SaaS — EverAfter

Dokumen ini menjelaskan implementasi ekspansi **Commercial Multi-Tenant SaaS** pada platform EverAfter, meliputi sistem peran, manajemen langganan, payment gateway Indonesia, *server-side feature gating*, panel Super Admin, serta pertimbangan migrasi database ke MySQL di masa mendatang.

---

## 1. Model Peran & RBAC (3 Peran)

| Peran | Cakupan | Hak Akses Utama |
| :--- | :--- | :--- |
| **`SUPER_ADMIN`** (`PlatformAdmin`) | Platform Global | Mengelola pengguna, workspace, langganan, harga paket & kuota, rekonsiliasi pembayaran, kupon promo, pengaturan platform, dan audit log melalui portal terpisah `/admin`. |
| **`OWNER`** (`WorkspaceMember`) | Satu Workspace Pernikahan | Mengelola seluruh persiapan pernikahan, mengundang/membatalkan partner, serta mengelola checkout, upgrade, pembatalan, dan downgrade langganan (`/app/billing`). |
| **`PARTNER`** (`WorkspaceMember`) | Satu Workspace Pernikahan | Berkolaborasi penuh pada data persiapan pernikahan dalam workspace bersama; dapat melihat status billing tetapi tidak dapat mengubah paket atau melakukan checkout. |

**Keamanan Pemisahan Sesi & Pencegahan Escalation:**
- Sesi pelanggan memakai cookie `everafter_session` (`AccountSession`), sedangkan sesi Super Admin memakai cookie terpisah `everafter_admin_session` (`AdminSession`).
- Pengguna biasa (`OWNER`/`PARTNER`) yang tidak memiliki baris aktif `platform_admins.isActive = true` ditolak dengan `401`/`403` dan dicatat ke `platform_audit_logs` sebagai `ADMIN_PRIVILEGE_ESCALATION_BLOCKED`.
- Super Admin mendukung **MFA TOTP (RFC 6238)** di `src/lib/totp.ts` (`/admin/settings` dan `/api/admin/auth/mfa/*`).
- Penangguhan akun (`User.status = "SUSPENDED"`) langsung menghapus seluruh sesi aktif `AccountSession` di SQLite dalam satu transaksi dan menolak login baru.

---

## 2. Status Langganan & Pengaruhnya terhadap Hak Akses

Implementasi siklus hidup langganan berada di `src/lib/subscriptions.ts` dan `src/lib/entitlements.ts`.

| Status | Arti & Kondisi Transisi | Akses Fitur |
| :--- | :--- | :--- |
| **`TRIAL`** | Periode uji coba aktif (`now <= trialEndsAt`). | Mendapat seluruh entitlement dari paket yang diuji coba. Setelah melewati `trialEndsAt`, otomatis bertransisi ke `EXPIRED`. |
| **`ACTIVE`** | Langganan aktif (`now <= expiresAt` atau `LIFETIME` dengan `expiresAt = null`). | Mendapat seluruh entitlement penuh sesuai paket (`FREE`, `PREMIUM_MONTHLY`, `PREMIUM_YEARLY`, atau `LIFETIME`). |
| **`PAST_DUE`** | Langganan berbayar melewati `expiresAt`, tetapi masih dalam masa tenggang (`now <= gracePeriodEndsAt`). | Akses fitur paket sebelumnya tetap dipertahankan selama masa tenggang disertai banner pengingat perpanjangan di aplikasi dan notifikasi `SUBSCRIPTION_EXPIRED`. |
| **`EXPIRED`** | Melewati `expiresAt` dan masa tenggang (`gracePeriodEndsAt`). | Sistem membatasi workspace ke hak akses paket **`FREE`** (`feature_*` berbayar terkunci di server). **Seluruh data pelanggan tetap tersimpan utuh dan tidak pernah dihapus.** |
| **`CANCELLED`** | Dibatalkan oleh Owner (`autoRenew = false`). | Jika masih dalam periode aktif berbayar (`now < expiresAt`), fitur tetap dapat digunakan hingga periode berakhir; setelahnya otomatis turun ke entitlement `FREE`. |

---

## 3. Sistem Feature Gating Terpusat (`src/lib/entitlements.ts`)

Seluruh aturan harga dan hak akses disimpan dinamis di `subscription_plans` dan `subscription_entitlements` (tanpa harga atau kuota hardcoded di UI):

- `max_guests`: Ditegakkan pada `POST /api/guests` dan `POST /api/guests/import`.
- `max_storage_mb`: Ditegakkan pada `POST /api/files/upload` berdasarkan total `StoredFile.sizeBytes` milik workspace.
- `feature_premium_invitations`: Ditegakkan saat memilih template `isPremium = true` pada `PATCH /api/invitations`.
- `feature_mahar`, `feature_seserahan`, `feature_vendors`, `feature_qr_checkin`, `feature_seating`, `feature_whatsapp_cloud`: Ditegakkan di server pada API Route Handler (`EntitlementError` -> HTTP `403 SUBSCRIPTION_REQUIRED`) serta halaman terkait dengan komponen `<UpgradeGate />`.

---

## 4. Payment Gateway Resmi (TriPay) & Keamanan Callback

EverAfter menggunakan **TriPay Closed Payment API** sebagai satu-satunya gateway pembayaran langganan SaaS (`src/lib/payments/tripay.ts` dan `src/lib/payments/service.ts`), terpisah penuh dari informasi hadiah/rekening tamu di undangan digital pasangan:
- **Dynamic Payment Channels**: `GET /api/billing/channels` mengambil daftar channel aktif langsung dari TriPay (`/merchant/payment-channel`) sesuai mode `TRIPAY_MODE` (`sandbox` atau `production`) tanpa hardcode.
- **Closed Payment Creation**: `POST /api/billing/checkout` membuat transaksi `/transaction/create` dengan signature `HMAC-SHA256(merchantCode + merchantRef + amount, TRIPAY_PRIVATE_KEY)` dan menyimpan instruksi, VA/`pay_code`, `qr_url`/`qr_string`, biaya, serta kedaluwarsa.
- **Callback Security** (`POST /api/webhooks/payments/tripay`): Memverifikasi header `X-Callback-Event === "payment_status"`, `X-Callback-Signature` (`HMAC-SHA256(rawBody, TRIPAY_PRIVATE_KEY)` via `crypto.timingSafeEqual`), `is_closed_payment`, `merchant_code` (jika tersedia), `merchant_ref`, `reference`, dan kesesuaian nominal tagihan.
- **Status Synchronization**: `POST /api/billing/payments/[id]/sync` memeriksa status live dari `/transaction/detail?reference=...` sebagai verifikasi sisi server.

**Jaminan Integritas Pembayaran:**
1. Nominal tagihan dihitung **100% di server** dari `subscription_plans.price_idr` dan validasi kupon.
2. `idempotencyKey` unik pada `payments` mencegah duplikasi transaksi checkout akibat klik ganda/jaringan lambat.
3. Callback memverifikasi signature dengan `crypto.timingSafeEqual`, mencatat event ter-sanitasi ke `payment_webhook_events`, dan memblokir pemrosesan ganda lewat `eventKey` unik.
4. Status langganan hanya diaktifkan oleh callback terverifikasi atau sinkronisasi API server TriPay (serta rekonsiliasi manual teraudit oleh Super Admin), **tidak pernah** dari sinyal redirect sisi klien.

---

## 5. Pertimbangan Migrasi SQLite ke MySQL di Masa Mendatang

Skema Prisma pada `prisma/schema.prisma` telah dirancang agar portabel ke MySQL 8.0+:
- Semua primary key memakai string UUID standar (`@default(uuid())`).
- Seluruh nominal keuangan memakai bilangan bulat Rupiah (`Int`).
- Tidak ada SQL mentah spesifik SQLite di lapisan bisnis/SaaS (PRAGMA WAL hanya ada pada bootstrap `src/lib/prisma.ts`).

**Langkah migrasi saat beralih ke MySQL:**
1. Ubah `datasource db` pada `prisma/schema.prisma` dari `provider = "sqlite"` ke `provider = "mysql"` dan perbarui `DATABASE_URL`.
2. Hapus pemanggilan `PRAGMA` khusus SQLite dari `ensureSqlitePragmas()` pada `src/lib/prisma.ts`.
3. Pastikan batas panjang `String` pada kolom `@unique`/`@@index` tetap kompatibel dengan `utf8mb4` InnoDB MySQL (berikan `@db.VarChar(...)` untuk teks indeks bila diperlukan).
4. Buat baseline migrasi MySQL (`npx prisma migrate dev`) lalu migrasikan data dari SQLite menggunakan skrip ETL berbasis Prisma Client kedua arah.
