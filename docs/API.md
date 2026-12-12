# Dokumentasi API — EverAfter

Dokumen ini mendokumentasikan **seluruh 78 API Route Handler** aktual yang terdapat di `src/app/api/`.

> **Catatan Arsitektur**: Proyek ini **tidak menggunakan Next.js Server Actions (`"use server"`)**. Seluruh operasi tulis/baca asinkron dari client berkomunikasi melalui HTTP API Route Handlers di bawah `/api/*` dengan validasi **Zod** di sisi server.

## Konvensi Umum

- **Autentikasi Sesi**: Menggunakan cookie `everafter_session` (`HttpOnly`, `SameSite=Lax`).
  - `requireUserApi()`: Mengharuskan user login; mengembalikan `401 Unauthorized` jika gagal.
  - `requireWorkspaceApi()`: Mengharuskan user login dan tergabung pada `workspace_members`; mengembalikan `401` atau `403` jika gagal.
- **Format Error Standar**: `{ "error": "Pesan kesalahan dalam Bahasa Indonesia" }` dengan kode HTTP `400`, `401`, `403`, `404`, `409`, `429`, atau `500`.
- **Rate Limiting**: Diterapkan in-memory per IP + aksi pada endpoint sensitif (`/api/auth/register`, `/api/auth/login`, `/api/auth/forgot-password`, `/api/public/invitations/[slug]/rsvp`).

---

## 1. Autentikasi & Profil Akun (8 Endpoint)

| Endpoint | Metode | Auth | Deskripsi & Validasi Utama | Response Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `/api/auth/register` | `POST` | Publik (Rate Limit 10/15m) | Registrasi user baru. Body: `{ name, email, password (min 8), phone? }`. Membuat `User`, `UserProfile`, `AuthToken(EMAIL_VERIFY)`, dan cookie sesi. | `201`: `{ user, redirectTo: "/onboarding", verificationUrl? }` (409 jika email ada) |
| `/api/auth/login` | `POST` | Publik (Rate Limit 15/15m) | Login email & password. Body: `{ email, password }`. Verifikasi `bcryptjs`, buat `AccountSession`, set cookie. | `200`: `{ user, hasWorkspace, redirectTo }` (401 jika salah) |
| `/api/auth/logout` | `POST` | Cookie Sesi | Menghapus record sesi di `account_sessions` dan menghapus cookie. | `200`: `{ ok: true }` |
| `/api/auth/me` | `GET` | `getCurrentUser()` | Mengambil profil user saat ini + ringkasan workspace aktif. | `200`: `{ user, workspace }` (401 jika belum login) |
| `/api/auth/forgot-password` | `POST` | Publik (Rate Limit 8/15m) | Membuat token `PASSWORD_RESET` (TTL 60 menit). Body: `{ email }`. | `200`: `{ message, devResetUrl? }` |
| `/api/auth/reset-password` | `POST` | Publik (Token) | Konsumsi token `PASSWORD_RESET`, perbarui `passwordHash`, dan hapus semua sesi lama. Body: `{ token, password }`. | `200`: `{ message }` (400 jika token invalid/expired) |
| `/api/auth/verify-email` | `POST` | Publik (Token) | Konsumsi token `EMAIL_VERIFY` dan set `emailVerifiedAt`. Body: `{ token }`. | `200`: `{ message }` (400 jika token invalid/expired) |
| `/api/profile` | `PATCH` | `requireUserApi` | Update `name`, `phone`, `bio`, `avatarUrl`, serta opsional ubah password (`currentPassword`, `newPassword`). | `200`: `{ user }` (400 jika password lama salah) |

---

## 2. Onboarding, Profil Pernikahan & Workspace (6 Endpoint)

| Endpoint | Metode | Auth & Otorisasi | Deskripsi & Validasi Utama | Response Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `/api/onboarding` | `POST` | `requireUserApi` | Membuat workspace + seluruh data default secara transaksional (`createWorkspaceWithDefaults`). Body: data mempelai, tanggal, venue, konsep, `registrationType`, `estimatedGuests`, `totalBudget`, `currentSavings`, `monthlySavingsTarget`. | `201`: `{ workspaceId, profileId, redirectTo: "/app/dashboard" }` |
| `/api/wedding-profile` | `GET`, `PATCH` | `requireWorkspaceApi` | `GET` profil pernikahan. `PATCH` update data kedua mempelai, foto, tanggal, venue, adat, `registrationType`, `estimatedGuests` & sinkronisasi nama workspace + `ActivityLog`. | `200`: `{ workspace?, profile }` |
| `/api/workspace/invite` | `GET`, `POST`, `DELETE` | `requireWorkspaceApi` (`POST`/`DELETE` wajib `role === "OWNER"`) | `GET`: daftar member & undangan. `POST`: undang email partner (`{ email }`), buat token 7 hari & notifikasi. `DELETE`: batalkan via `?id=`. | `200`/`201`: `{ members, invitations }` / `{ invitation, inviteUrl }` |
| `/api/workspace/invite/[token]` | `GET` | Publik | Melihat ringkasan undangan kolaborasi (nama workspace, pengundang, email tujuan, status, masa berlaku). | `200`: `{ invitation }` (404 jika tak ada) |
| `/api/workspace/invite/[token]/accept` | `POST` | `requireUserApi` | Menerima undangan partner. Memverifikasi email user cocok dengan email undangan (`403` jika beda), menambah user sebagai `PARTNER` dalam transaksi. | `200`: `{ workspaceId, redirectTo: "/app/dashboard" }` |
| `/api/after-wedding` | `PATCH` | `requireWorkspaceApi` | Simpan `thankYouTemplate` dan status arsip `isArchived`. | `200`: `{ profile }` |

---

## 3. Penyimpanan File Privat & Media Publik (3 Endpoint)

| Endpoint | Metode | Auth & Otorisasi | Deskripsi & Validasi Utama | Response Sukses |
| :--- | :--- | :--- | :--- | :--- |
| `/api/files/upload` | `POST` | `requireWorkspaceApi` | `multipart/form-data` (`file`, `module`, `isPublic`). Validasi MIME (JPG/PNG/WEBP/GIF maks 5MB; PDF/audio maks 10MB; video galeri maks 25MB). `isPublic=true` hanya diizinkan bila `module === "INVITATION"`. | `201`: `{ id, url, originalName, mimeType, sizeBytes, isPublic }` |
| `/api/files/[id]` | `GET` | `requireWorkspaceApi` | Mengalirkan file privat jika `storedFile.workspaceId === workspace.id` (`403` jika lintas workspace) dengan header `X-Content-Type-Options: nosniff`. | `200`: Binary stream |
| `/api/public-media/[id]` | `GET` | Publik | Mengalirkan media **hanya** jika `storedFile.isPublic === true`. File privat selalu mengembalikan `404`. | `200`: Binary stream (`404` jika privat/tak ada) |

---

## 4. Checklist, Kalender & Timeline (6 Endpoint)

| Endpoint | Metode | Auth | Deskripsi | Response |
| :--- | :--- | :--- | :--- | :--- |
| `/api/tasks` | `GET`, `POST` | `requireWorkspaceApi` | List semua tugas + kategori; buat tugas baru (`title`, `categoryId?`, `priority`, `status`, `dueDate?`, `assignedLabel?`, `notes?`). | `200`: `{ tasks, categories }` / `201`: `{ task }` |
| `/api/tasks/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Update status/detail tugas (otomatis atur `completedAt` saat `DONE`) atau hapus tugas milik workspace. | `200`: `{ task }` / `{ ok: true }` |
| `/api/tasks/categories` | `POST` | `requireWorkspaceApi` | Tambah kategori checklist kustom (`{ name }`). | `201`: `{ category }` |
| `/api/tasks/generate` | `POST` | `requireWorkspaceApi` | Tambah tugas rekomendasi berdasarkan `weddingDate` tanpa menduplikasi judul yang sudah ada. | `200`: `{ createdCount, tasks }` |
| `/api/events` | `GET`, `POST` | `requireWorkspaceApi` | List & buat agenda/milestone kalender (`title`, `eventType`, `startAt`, `endAt?`, `allDay`, `location?`, `assignedTo?`). | `200`: `{ events }` / `201`: `{ event }` |
| `/api/events/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Edit/jadwalkan ulang atau hapus agenda milik workspace. | `200`: `{ event }` / `{ ok: true }` |

---

## 5. Keuangan, Tabungan, Mahar & Seserahan (13 Endpoint)

| Endpoint | Metode | Auth | Deskripsi | Response |
| :--- | :--- | :--- | :--- | :--- |
| `/api/budget` | `GET`, `PATCH` | `requireWorkspaceApi` | Ambil ringkasan budget + kategori + transaksi, atau ubah `totalBudget` (Int IDR) & `notes`. | `200`: `{ budget, categories, transactions }` |
| `/api/budget/categories` | `POST` | `requireWorkspaceApi` | Buat kategori budget kustom (`{ name, plannedAmount }`). | `201`: `{ category }` |
| `/api/budget/categories/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Ubah nama/pagu rencana atau hapus kategori budget. | `200`: `{ category }` / `{ ok: true }` |
| `/api/transactions` | `GET`, `POST` | `requireWorkspaceApi` | List atau catat transaksi (`INCOME`/`EXPENSE`, `DP`/`INSTALLMENT`/`FULL`/`REFUND`, `PAID`/`PENDING`/`OVERDUE`, nominal `amount` Int > 0). | `200`: `{ transactions }` / `201`: `{ transaction }` |
| `/api/transactions/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Perbarui status bayar/detail atau hapus transaksi. | `200`: `{ transaction }` / `{ ok: true }` |
| `/api/savings` | `GET`, `PATCH` | `requireWorkspaceApi` | Ambil goal & riwayat setoran; ubah `targetAmount`, `monthlyTarget`, `weeklyTarget`. | `200`: `{ goal, contributions }` |
| `/api/savings/contributions` | `POST` | `requireWorkspaceApi` | Catat setoran (`contributor`, `amount` Int > 0) dan hitung ulang `currentAmount` dalam `$transaction`; kirim notifikasi jika target 100%. | `201`: `{ contribution, goal }` |
| `/api/savings/contributions/[id]` | `DELETE` | `requireWorkspaceApi` | Hapus setoran & hitung ulang `currentAmount` dalam `$transaction`. | `200`: `{ goal }` |
| `/api/mahar` | `GET`, `POST` | `requireWorkspaceApi` | List & tambah item mahar (`CASH`/`GOLD`/`JEWELRY`/`RELIGIOUS`/`PRAYER`/`CUSTOM`). Jika `syncToBudget && PURCHASED`, upsert ke `transactions` via `syncModuleTransaction`. | `200`: `{ dowry, items }` / `201`: `{ item }` |
| `/api/mahar/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Update atau hapus item mahar beserta sinkronisasi/penghapusan transaksi terkait dalam `$transaction`. | `200`: `{ item }` / `{ ok: true }` |
| `/api/seserahan` | `GET`, `POST` | `requireWorkspaceApi` | List kategori & item seserahan; tambah item dengan opsional `syncToBudget`. | `200`: `{ categories, items }` / `201`: `{ item }` |
| `/api/seserahan/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Update status beli/kemas atau hapus item seserahan + sinkronisasi transaksi budget. | `200`: `{ item }` / `{ ok: true }` |
| `/api/seserahan/categories` | `POST` | `requireWorkspaceApi` | Tambah kategori seserahan kustom (`{ name }`). | `201`: `{ category }` |

---

## 6. Vendor, Tamu, Undangan Digital, WhatsApp, RSVP & Check-in (17 Endpoint)

| Endpoint | Metode | Auth | Deskripsi | Response |
| :--- | :--- | :--- | :--- | :--- |
| `/api/vendors` | `GET`, `POST` | `requireWorkspaceApi` | List vendor (+ payments & contracts) atau buat vendor privat baru. | `200`: `{ vendors }` / `201`: `{ vendor }` |
| `/api/vendors/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Edit vendor; hapus vendor sekaligus menghapus transaksi budget tertaut (`removeModuleTransaction`). | `200`: `{ vendor }` / `{ ok: true }` |
| `/api/vendors/[id]/payments` | `POST` | `requireWorkspaceApi` | Tambah termin DP/cicilan/final; otomatis sinkron ke Budget bila `syncToBudget && status === "PAID"`. | `201`: `{ payment }` |
| `/api/vendors/payments/[paymentId]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Tandai lunas/ubah nominal (sinkron ke Budget) atau hapus termin + transaksi tertaut. | `200`: `{ payment }` / `{ ok: true }` |
| `/api/vendors/[id]/contracts` | `POST`, `DELETE` | `requireWorkspaceApi` | Lampirkan file kontrak privat (`title`, `fileUrl`) atau hapus via `?contractId=`. | `201`: `{ contract }` / `200`: `{ ok: true }` |
| `/api/guests` | `GET`, `POST` | `requireWorkspaceApi` | List tamu + grup + slug undangan; tambah tamu baru & otomatis buat `GuestInvitation` + `InvitationToken` + `qrPayload`. | `200`: `{ guests, groups, invitation }` / `201`: `{ guest }` |
| `/api/guests/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Update detail/RSVP tamu atau hapus tamu. | `200`: `{ guest }` / `{ ok: true }` |
| `/api/guests/groups` | `POST` | `requireWorkspaceApi` | Upsert grup keluarga/tamu (`{ name, side }`). | `201`: `{ group }` |
| `/api/guests/import` | `POST` | `requireWorkspaceApi` | Impor CSV (`{ csv }`, maks 500 baris), buat grup bila belum ada, dan hasilkan token QR unik per tamu. | `201`: `{ importedCount, guests }` |
| `/api/invitations` | `GET`, `PATCH` | `requireWorkspaceApi` | Ambil & perbarui konten undangan digital, template, custom slug (cek unik `409`), toggle `isPublished`, serta `settings`. | `200`: `{ invitation, templates? }` |
| `/api/invitations/media` | `POST`, `DELETE` | `requireWorkspaceApi` | Tambah atau hapus (`?id=`) foto galeri undangan publik. | `201`: `{ media }` / `200`: `{ ok: true }` |
| `/api/whatsapp/templates` | `GET`, `POST` | `requireWorkspaceApi` | List & buat template pesan WhatsApp (`name`, `tone`, `body`). | `200`: `{ templates }` / `201`: `{ template }` |
| `/api/whatsapp/templates/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Edit atau hapus template pesan WhatsApp milik workspace. | `200`: `{ template }` / `{ ok: true }` |
| `/api/whatsapp/distribute` | `POST` | `requireWorkspaceApi` | Catat `InvitationDistributionLog` (`SHARED_BY_USER` / `PREPARED`) dan perbarui `guest.invitationStatus`. | `201`: `{ log, guest }` |
| `/api/whatsapp/cloud-queue` | `POST` | `requireWorkspaceApi` | Antrean kirim resmi Meta Cloud API v20.0. Jika kredensial kosong, menyimpan status `DISABLED_NO_CREDENTIALS` tanpa memalsukan pengiriman. | `200`: `{ configured, queue, message? }` |
| `/api/public/invitations/[slug]/rsvp` | `POST` | Publik (Rate Limit 20/15m) | Kirim RSVP & ucapan pada undangan terpublikasi. Memvalidasi `guestToken` (jika ada) harus milik `workspaceId` undangan (`403` jika beda). | `201`: `{ rsvp }` (404 jika draft) |
| `/api/checkin` | `GET`, `POST` | `requireWorkspaceApi` | `GET` daftar tamu check-in. `POST` (`{ qrPayload \| token \| guestId }`) validasi dalam workspace, cegah duplikasi (`409`), catat `checkedInAt`. | `200`: `{ guest }` (`409` duplikat, `404` invalid) |

---

## 7. Seating, Dokumen, Busana, Cincin, Moodboard, Rundown, Galeri, Catatan & Notifikasi (25 Endpoint)

| Endpoint | Metode | Auth | Deskripsi | Response |
| :--- | :--- | :--- | :--- | :--- |
| `/api/seating/tables` | `GET`, `POST` | `requireWorkspaceApi` | List meja + penempatan + tamu; buat meja baru (`eventType`, `name`, `shape`, `capacity`). | `200`: `{ tables, guests }` / `201`: `{ table }` |
| `/api/seating/tables/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Edit meja (cek `capacity >= usedSeats`) atau hapus meja. | `200`: `{ table }` / `{ ok: true }` |
| `/api/seating/assignments` | `POST` | `requireWorkspaceApi` | Tempatkan tamu ke meja (`{ tableId, guestId, seatCount? }`). Cek duplikasi layout (`409`) & kapasitas (`400`). | `201`: `{ assignment }` |
| `/api/seating/assignments/[id]` | `DELETE` | `requireWorkspaceApi` | Hapus tamu dari meja. | `200`: `{ ok: true }` |
| `/api/documents` | `GET`, `POST` | `requireWorkspaceApi` | List & tambah dokumen nikah (`workflowType`, `name`, `status`, `fileUrl?`). | `200`: `{ documents }` / `201`: `{ document }` |
| `/api/documents/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Update status/file atau hapus dokumen. | `200`: `{ document }` / `{ ok: true }` |
| `/api/documents/workflow` | `POST` | `requireWorkspaceApi` | Muat checklist template resmi `KUA` atau `DUKCAPIL` tanpa duplikasi nama. | `200`: `{ createdCount, documents }` |
| `/api/outfits` | `GET`, `POST` | `requireWorkspaceApi` | List & tambah item busana (`personRole`, `attireStyle`, `name`, `size`, dll.). | `200`: `{ outfits }` / `201`: `{ outfit }` |
| `/api/outfits/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Edit atau hapus item busana. | `200`: `{ outfit }` / `{ ok: true }` |
| `/api/outfits/[id]/schedules` | `POST`, `DELETE` | `requireWorkspaceApi` | Tambah jadwal fitting (`title`, `scheduledAt`, `location?`) atau hapus via `?scheduleId=`. | `201`: `{ schedule }` / `200`: `{ ok: true }` |
| `/api/rings` | `GET`, `POST` | `requireWorkspaceApi` | List & tambah data cincin nikah (`material`, `metalType`, `ringSize`, `engravingText`, dll.). | `200`: `{ rings }` / `201`: `{ ring }` |
| `/api/rings/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Update atau hapus data cincin nikah. | `200`: `{ ring }` / `{ ok: true }` |
| `/api/moodboard` | `GET`, `POST` | `requireWorkspaceApi` | List & tambah inspirasi (`category`, `title`, `imageUrl?`, `colorHex?`). | `200`: `{ items }` / `201`: `{ item }` |
| `/api/moodboard/[id]` | `DELETE` | `requireWorkspaceApi` | Hapus item moodboard. | `200`: `{ ok: true }` |
| `/api/rundown` | `GET`, `POST` | `requireWorkspaceApi` | List & tambah sesi rundown (`segment`, `title`, `startTime`, `endTime`, `location?`). | `200`: `{ items }` / `201`: `{ item }` |
| `/api/rundown/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Edit atau hapus sesi rundown. | `200`: `{ item }` / `{ ok: true }` |
| `/api/rundown/template` | `POST` | `requireWorkspaceApi` | Muat 5 sesi template standar Akad & Resepsi Indonesia. | `200`: `{ createdCount, items }` |
| `/api/gallery/albums` | `GET`, `POST` | `requireWorkspaceApi` | List album (+ foto) & buat album galeri baru. | `200`: `{ albums }` / `201`: `{ album }` |
| `/api/gallery/albums/[id]` | `DELETE` | `requireWorkspaceApi` | Hapus album galeri. | `200`: `{ ok: true }` |
| `/api/gallery/photos` | `POST` | `requireWorkspaceApi` | Tambahkan foto/video ke album (`albumId`, `url`, `mediaType`). | `201`: `{ photo }` |
| `/api/gallery/photos/[id]` | `DELETE` | `requireWorkspaceApi` | Hapus foto/video dari album. | `200`: `{ ok: true }` |
| `/api/notes` | `GET`, `POST` | `requireWorkspaceApi` | List & buat catatan bersama (`title`, `content`, `category`, `isPinned`). | `200`: `{ notes }` / `201`: `{ note }` |
| `/api/notes/[id]` | `PATCH`, `DELETE` | `requireWorkspaceApi` | Edit/pin/unpin atau hapus catatan. | `200`: `{ note }` / `{ ok: true }` |
| `/api/notifications` | `GET`, `PATCH` | `requireWorkspaceApi` | `GET`: jalankan `generateWorkspaceAlerts()` lalu kembalikan daftar notifikasi. `PATCH`: tandai satu (`{ id }`) atau semua (`{ markAll: true }`) terbaca. | `200`: `{ notifications }` / `{ ok: true }` |
| `/api/notifications/[id]` | `DELETE` | `requireWorkspaceApi` | Hapus notifikasi milik workspace. | `200`: `{ ok: true }` |

---

## 8. SaaS Billing, Paket Langganan, TriPay Payment Gateway & Super Admin

### 8.1 Paket, Checkout, Status & Callback TriPay

| Endpoint | Metode | Auth & Otorisasi | Deskripsi | Response |
| :--- | :--- | :--- | :--- | :--- |
| `/api/plans` | `GET` | Publik | Mengambil daftar `SubscriptionPlan` aktif + `SubscriptionEntitlement` terurut `sortOrder`. | `200`: `{ plans }` |
| `/api/billing/channels` | `GET` | `requireWorkspaceApi` | Mengambil channel aktif secara dinamis dari `GET {baseUrl}/merchant/payment-channel` TriPay (`Authorization: Bearer TRIPAY_API_KEY`). Tidak pernah meng-hardcode channel maupun mengekspos kredensial. | `200`: `{ configured, mode, channels, error? }` |
| `/api/billing/subscription` | `GET` | `requireWorkspaceApi` | Mengambil ringkasan entitlement aktif hasil rekonsiliasi siklus hidup + riwayat langganan workspace. | `200`: `{ role, entitlements, subscriptions }` |
| `/api/billing/checkout` | `POST` | `requireWorkspaceApi` (`role === "OWNER"`) | Membuat transaksi Closed Payment TriPay (`POST {baseUrl}/transaction/create`). Harga dihitung 100% di server dari `subscription_plans.price_idr`, mendukung `couponCode` dan `idempotencyKey`. Body: `{ planCode, paymentMethod, couponCode?, idempotencyKey? }`. | `201`/`200`: `{ payment, invoice, plan, instructions, reusedIdempotent, immediateActivation }` |
| `/api/billing/coupons/validate` | `POST` | `requireWorkspaceApi` | Memvalidasi kupon promo untuk paket tujuan (`{ code, planCode }`). | `200`: `{ valid, code, discountIdr, finalAmountIdr }` |
| `/api/billing/payments/[id]` | `GET` | `requireWorkspaceApi` | Mengambil status pembayaran terbaru milik workspace beserta `instructions` dan `invoice`. | `200`: `{ payment, instructions }` |
| `/api/billing/payments/[id]/sync` | `POST` | `requireWorkspaceApi` | Menarik detail live dari `GET {baseUrl}/transaction/detail?reference=...` TriPay, memvalidasi `merchant_ref` & nominal, dan menyinkronkan status `PAID`/`EXPIRED`/`FAILED`. | `200`: `{ payment, instructions, synced }` |
| `/api/billing/subscription/cancel` | `POST` | `requireWorkspaceApi` (`OWNER`) | Membatalkan perpanjangan langganan tanpa menghapus data pelanggan. | `200`: `{ subscription, message }` |
| `/api/billing/subscription/downgrade` | `POST` | `requireWorkspaceApi` (`OWNER`) | Mengubah paket workspace kembali ke `FREE`. | `200`: `{ subscription, message }` |
| `/api/billing/history` | `GET` | `requireWorkspaceApi` | Riwayat `subscriptions`, `payments`, dan `invoices` milik workspace. | `200`: `{ subscriptions, payments, invoices }` |
| `/api/webhooks/payments/tripay` | `POST` | Resmi TriPay Callback (HMAC-SHA256) | Endpoint resmi penerima notifikasi IPN/Callback TriPay. Memvalidasi header `X-Callback-Event === "payment_status"`, `X-Callback-Signature` (`HMAC-SHA256(rawBody, TRIPAY_PRIVATE_KEY)`), `is_closed_payment`, `merchant_code` (jika dikirim), `merchant_ref`, `reference`, nominal tagihan, dan deduplikasi idempotent `eventKey`. Hanya `status === "PAID"` yang mengaktifkan langganan. | `200`: `{ success: true, duplicate?, orderId, paymentStatus }` (`401`/`403` jika signature/event invalid) |

### 8.2 Super Admin API (`/api/admin/*`)

Seluruh endpoint di bawah memerlukan sesi `everafter_admin_session` (`requireSuperAdminApi()`, termasuk verifikasi MFA jika `mfaEnabled === true`).

| Endpoint | Metode | Deskripsi |
| :--- | :--- | :--- |
| `/api/admin/auth/login`, `/logout`, `/me` | `POST` / `GET` | Autentikasi terpisah Super Admin + pencatatan audit log & blokir eskalasi hak akses. |
| `/api/admin/auth/mfa/setup`, `/verify` | `POST` | Enrollment QR TOTP & verifikasi kode 6 digit MFA Super Admin. |
| `/api/admin/analytics` | `GET` | KPI platform SaaS (user, workspace, MRR, transaksi, registrasi & pembayaran terbaru). |
| `/api/admin/users`, `/api/admin/users/[id]` | `GET`, `PATCH` | Kelola pengguna & penangguhan akun (otomatis mencabut seluruh sesi user). |
| `/api/admin/workspaces`, `/api/admin/workspaces/[id]` | `GET`, `PATCH` | Kelola workspace pasangan & penangguhan workspace. |
| `/api/admin/subscriptions`, `/[id]` | `GET`, `PATCH` | Kelola status langganan, ubah paket, atau perpanjang durasi hari. |
| `/api/admin/plans`, `/[id]` | `GET`, `POST`, `PATCH` | Konfigurasi paket, harga IDR, masa tenggang, kuota tamu/storage, dan fitur entitlement. |
| `/api/admin/payments`, `/[id]/reconcile` | `GET`, `POST` | Laporan pendapatan bulanan, breakdown channel TriPay, log callback, dan rekonsiliasi teraudit. |
| `/api/admin/coupons`, `/[id]` | `GET`, `POST`, `PATCH`, `DELETE` | Kelola kupon promo SaaS. |
| `/api/admin/settings`, `/api/admin/audit-logs` | `GET`, `PATCH` | Konfigurasi parameter SaaS global & jejak audit immutable `platform_audit_logs`. |

---

## 9. Endpoint Terencana / Belum Diimplementasikan

- `GET /api/auth/google` & callback — Integrasi Google OAuth (variabel `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` baru berupa placeholder di `.env.example`).
- `POST /api/webhooks/whatsapp` — Penerima event `SENT`/`DELIVERED`/`READ`/`FAILED` dari Meta WhatsApp Cloud API untuk mengisi tabel `whatsapp_delivery_events`.
- `POST /api/tasks/[id]/comments` — Komentar pada tugas checklist (`task_comments`).
- `GET /api/health` — Endpoint *health check* terstruktur untuk pemantauan Nginx/PM2.
