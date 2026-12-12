# Arsitektur Teknis EverAfter

Dokumen ini menjelaskan arsitektur teknis aktual **EverAfter** berdasarkan implementasi kode di `src/`.

## 1. Gambaran Umum Arsitektur

EverAfter dibangun sebagai aplikasi **full-stack monolith** menggunakan **Next.js 15 App Router** dengan **SQLite** sebagai basis data persisten melalui **Prisma ORM 6.19.3**.

```mermaid
flowchart TD
    Browser["Browser Desktop & Mobile"]
    Nginx["Nginx Reverse Proxy + SSL (Produksi)"]
    MW["Next.js Middleware (src/middleware.ts)"]
    RSC["Server Components (/app/*, /i/[slug])"]
    API["78 API Route Handlers (/api/*)"]
    Lib["Domain & Core Helpers (src/lib/*)"]
    Prisma["Prisma Client Singleton (src/lib/prisma.ts)"]
    SQLite[("SQLite WAL DB (prisma/dev.db)")]
    Storage[("Local Storage (./storage/private & public)")]

    Browser --> Nginx --> MW
    MW -->|Cookie check| RSC
    Browser -->|JSON / Multipart| API
    RSC --> Lib
    API --> Lib
    Lib --> Prisma --> SQLite
    Lib --> Storage
```

---

## 2. Arsitektur Frontend

- **Routing & Layout**:
  - `src/app/layout.tsx`: Root layout memuat font Google (`Cormorant Garamond` sebagai `--font-serif` dan `Plus Jakarta Sans` sebagai `--font-sans`), bahasa HTML `id`, serta `<Toaster />` global dari `sonner`.
  - `src/app/(public)/layout.tsx`: Layout situs pemasaran publik dengan `PublicNavbar` dan `PublicFooter`.
  - `src/app/app/layout.tsx`: Layout aplikasi privat yang memverifikasi sesi & workspace aktif melalui `requireWorkspacePage()`, menghitung notifikasi belum terbaca, dan merender `AppShell` (`src/components/app/app-shell.tsx`) dengan sidebar desktop yang dapat diciutkan, header tablet/mobile, bottom navigation 5 tab, dan drawer menu lengkap.
- **Komponen UI (`src/components/ui/`)**: 19 komponen terstandarisasi berbasis Tailwind CSS v4 (`src/app/globals.css`) dengan palet ivory (`#FAF8F5`), cream (`#F3EFEA`), sand border (`#E8DFD3`), dan sage green (`#5C7C67` / `#476251`).
- **Pola Server/Client Component**: Halaman privat (`src/app/app/*/page.tsx`) berupa **Server Component** yang melakukan query awal langsung ke SQLite via Prisma (sudah tersaring `workspace.id`), lalu melempar data ter-serialisasi ke **Client Component** interaktif di `src/components/app/*-client.tsx`.

---

## 3. Arsitektur Backend & API

- **API Route Handlers (`src/app/api/`)**: Seluruh mutasi data (Create, Update, Delete), upload/download file, serta endpoint publik RSVP ditangani oleh **78 file `route.ts`** yang mengekspor handler HTTP (`GET`, `POST`, `PATCH`, `DELETE`).
- **Catatan Server Actions**: Kode sumber saat ini **tidak menggunakan Next.js Server Actions (`"use server"`)**. Seluruh interaksi client-server memakai `fetch` ke `/api/*` dengan validasi **Zod** di sisi server.
- **Layer Utilitas & Domain (`src/lib/`)**: Karena tidak ada direktori terpisah `src/services/`, seluruh logika bisnis bersama berada di `src/lib/`:
  - `src/lib/prisma.ts`: Singleton `PrismaClient` dengan eksekusi `PRAGMA busy_timeout = 5000`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, dan `PRAGMA synchronous = NORMAL`.
  - `src/lib/auth.ts`: Hashing `bcryptjs`, HMAC-SHA256 token, manajemen `account_sessions`, `requireUserPage/Api`, `requireWorkspacePage/Api`, `assertWorkspaceAccess`.
  - `src/lib/workspace-defaults.ts`: Generator transaksional workspace baru (`createWorkspaceWithDefaults`), daftar kategori/tugas/dokumen default, `logActivity`, dan `createNotification`.
  - `src/lib/finance-sync.ts`: Sinkronisasi transaksional lintas modul (`MAHAR`, `SESERAHAN`, `VENDOR`) ke `transactions` menggunakan kunci unik `(workspaceId, sourceModule, sourceItemId)`.
  - `src/lib/storage.ts`: Validasi MIME & ukuran file serta abstraksi `StorageProvider` (`LocalStorageProvider`).
  - `src/lib/rate-limit.ts`: Sliding-window rate limiter in-memory per IP + aksi.
  - `src/lib/whatsapp.ts`: Rendering placeholder pesan & builder URL WhatsApp Click-to-Chat serta cek kredensial Cloud API.
  - `src/lib/alerts.ts`: Generator pengingat pintar tugas terlambat dan pembayaran vendor jatuh tempo.
  - `src/lib/utils.ts`: Formatter IDR (`formatIDR`), tanggal Indonesia (`date-fns` locale `id`), `slugify`, dan normalisasi nomor WhatsApp (`08...` -> `628...`).

---

## 4. Alur Autentikasi & Otorisasi Workspace

```mermaid
sequenceDiagram
    participant U as Browser
    participant MW as Middleware
    participant SC as Server Component / API
    participant Auth as src/lib/auth.ts
    participant DB as SQLite

    U->>MW: Request /app/budget (Cookie: everafter_session)
    alt Cookie tidak ada
        MW-->>U: 307 Redirect ke /login
    else Cookie ada
        MW->>SC: Lanjutkan request
        SC->>Auth: requireWorkspacePage() / requireWorkspaceApi()
        Auth->>Auth: hashToken(rawToken) via HMAC-SHA256
        Auth->>DB: SELECT account_sessions + user WHERE token_hash & expires_at > now
        alt Sesi tidak valid / expired
            Auth-->>U: Redirect /login atau 401 JSON
        else Sesi valid
            Auth->>DB: SELECT workspace_members WHERE user_id = user.id
            alt Belum punya workspace
                Auth-->>U: Redirect /onboarding atau 403 JSON
            else Anggota sah (OWNER / PARTNER)
                Auth-->>SC: { user, workspace, role }
                SC->>DB: Query data WHERE workspace_id = workspace.id
            end
        end
    end
```

**Prinsip Otorisasi Penting**:
- Middleware (`src/middleware.ts`) hanya melakukan pengecekan awal keberadaan cookie `everafter_session` untuk rute `/app/*` dan `/onboarding/*`.
- Validasi kriptografis sesi dan keanggotaan workspace selalu dilakukan di sisi server melalui `requireUserApi()` / `requireWorkspaceApi()` (API) atau `requireWorkspacePage()` (Page).
- API tidak pernah menerima `workspaceId` dari body/query request client untuk menentukan akses data; seluruh operasi CRUD memfilter `workspaceId: workspace.id` milik user terautentikasi.

---

## 5. Penyimpanan File (`src/lib/storage.ts`)

Sistem mendefinisikan interface `StorageProvider` (`save`, `read`, `delete`) dengan implementasi aktif `LocalStorageProvider`:
1. File diunggah via `POST /api/files/upload` (wajib terautentikasi & punya workspace).
2. `validateUploadFile()` membatasi MIME ke gambar (`jpeg`, `png`, `webp`, `gif` maks 5MB), dokumen (`pdf` maks 10MB), audio (`mp3`, `wav`, `ogg` maks 10MB), dan video galeri (`mp4`, `webm`, `mov` maks 25MB).
3. File publik hanya diizinkan untuk `module === "INVITATION"` dengan `isPublic === true`, disimpan di `STORAGE_ROOT/public/<workspaceId>/<module>/<uuid>.<ext>` dan disajikan via `GET /api/public-media/[id]`.
4. File privat (dokumen KUA/Dukcapil, kontrak vendor, foto profil, mahar, seserahan, galeri privat) disimpan di `STORAGE_ROOT/private/<workspaceId>/<module>/<uuid>.<ext>` dan **hanya** dapat diakses melalui `GET /api/files/[id]` setelah memverifikasi `file.workspaceId === activeWorkspace.id`.

---

## 6. Arsitektur Undangan Digital, WhatsApp & QR Check-in

```mermaid
sequenceDiagram
    participant Couple as Pasangan (/app/invitations)
    participant API as API Routes
    participant DB as SQLite
    participant WA as WhatsApp Click-to-Chat
    participant Guest as Tamu (/i/[slug]?to=token)
    participant Gate as Meja Check-in (/app/checkin)

    Couple->>API: PATCH /api/invitations (isPublished=true)
    Couple->>WA: Klik Kirim via WhatsApp (wa.me/62...?text=...)
    Couple->>API: POST /api/whatsapp/distribute (status: SHARED_BY_USER)
    API->>DB: Simpan InvitationDistributionLog & update Guest.invitationStatus="SHARED"
    Guest->>API: GET /i/[slug]?to=token
    API->>DB: Verifikasi GuestInvitation (token + workspaceId undangan)
    API->>DB: Update openedAt, openCount++, invitationStatus="OPENED"
    API-->>Guest: Tampilkan nama tamu, QR ticket, form RSVP & ucapan
    Guest->>API: POST /api/public/invitations/[slug]/rsvp
    API->>DB: Simpan RsvpResponse, update Guest.rsvpStatus, buat Notification
    Gate->>API: POST /api/checkin { qrPayload }
    API->>DB: Cek checkedIn==false dalam workspace -> set checkedIn=true & checkedInAt
```

- **Integritas Data Publik**: Halaman `/i/[slug]` dan `/i/[slug]/rsvp` melakukan query langsung ke `Invitation` dengan syarat `isPublished: true`, serta hanya memilih kolom publik (tidak mengambil `budget`, `vendors`, `weddingDocuments`, atau `notes`).
- **Kejujuran Pelacakan WhatsApp**: Pengiriman via `wa.me` mencatat `SHARED_BY_USER`, bukan status terkirim/terbaca. Integrasi resmi Meta Graph API v20.0 tersedia di `POST /api/whatsapp/cloud-queue`, namun apabila `WHATSAPP_CLOUD_API_TOKEN` atau `WHATSAPP_PHONE_NUMBER_ID` kosong, permintaan disimpan dengan status `DISABLED_NO_CREDENTIALS`.
