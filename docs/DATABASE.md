# Dokumentasi Database — EverAfter

Dokumen ini mendeskripsikan implementasi basis data **SQLite** aktual menggunakan **Prisma ORM `6.19.3`** berdasarkan `prisma/schema.prisma`, `src/lib/prisma.ts`, `prisma/migrations/`, dan `prisma/seed.ts`.

---

## 1. Konfigurasi Database & Prisma ORM

- **Provider**: `sqlite` (`datasource db { provider = "sqlite"; url = env("DATABASE_URL") }`)
- **File Lokal Default**: `prisma/dev.db` (`DATABASE_URL="file:./dev.db"`)
- **Konfigurasi Runtime (`src/lib/prisma.ts`)**: Singleton `PrismaClient` menjalankan 4 pragma SQLite melalui `ensureSqlitePragmas()` (dengan deduplikasi promise agar aman terhadap pemanggilan paralel):
  - `PRAGMA busy_timeout = 5000;`
  - `PRAGMA foreign_keys = ON;`
  - `PRAGMA journal_mode = WAL;`
  - `PRAGMA synchronous = NORMAL;`
- **Konvensi Skema**:
  - Primary Key: `String @id @default(uuid())` (UUID v4) pada seluruh **54 model**.
  - Nama tabel SQLite: `snake_case` melalui `@@map("...")`.
  - Nominal uang IDR: Disimpan sebagai `Int` (bilangan bulat Rupiah) untuk menghindari galat floating-point.
  - Status/Enum: Disimpan sebagai `String` dengan validasi Zod di layer API agar portabel untuk migrasi masa depan ke MySQL/PostgreSQL.

---

## 2. Diagram Entity-Relationship (ER)

### A. Autentikasi, Workspace, Keuangan & Vendor

```mermaid
erDiagram
    users ||--o| user_profiles : has
    users ||--o{ account_sessions : owns
    users ||--o{ auth_tokens : receives
    users ||--o{ workspace_members : joins
    wedding_workspaces ||--o{ workspace_members : contains
    wedding_workspaces ||--o{ workspace_invitations : sends
    wedding_workspaces ||--o| wedding_profiles : describes
    wedding_workspaces ||--o| budgets : has
    wedding_workspaces ||--o{ budget_categories : defines
    wedding_workspaces ||--o{ transactions : records
    budget_categories ||--o{ transactions : classifies
    vendors ||--o{ vendor_payments : schedules
    vendors ||--o{ vendor_contracts : attaches
    vendors ||--o{ transactions : links
    wedding_workspaces ||--o| savings_goals : tracks
    savings_goals ||--o{ savings_contributions : accumulates
    wedding_workspaces ||--o| dowries : owns
    dowries ||--o{ dowry_items : lists
    wedding_workspaces ||--o| hantaran : owns
    hantaran ||--o{ hantaran_categories : groups
    hantaran ||--o{ hantaran_items : lists
```

### B. Tamu, Undangan Digital, WhatsApp, Seating & Hari-H

```mermaid
erDiagram
    wedding_workspaces ||--o{ guest_groups : organizes
    guest_groups ||--o{ guests : contains
    wedding_workspaces ||--o{ guests : invites
    guests ||--o| guest_invitations : gets
    guests ||--o{ invitation_tokens : owns
    guests ||--o{ rsvp_responses : submits
    guests ||--o{ invitation_distribution_logs : logs
    guests ||--o{ whatsapp_message_queue : queues
    whatsapp_message_queue ||--o{ whatsapp_delivery_events : tracks
    invitation_templates ||--o{ invitations : styles
    wedding_workspaces ||--o| invitations : publishes
    invitations ||--o| invitation_settings : configures
    invitations ||--o{ invitation_media : displays
    invitations ||--o{ invitation_sections : defines
    invitations ||--o{ rsvp_responses : receives
    seating_tables ||--o{ seating_assignments : seats
    guests ||--o{ seating_assignments : occupies
    rundown_items ||--o{ event_responsibilities : assigns
    gallery_albums ||--o{ gallery_photos : stores
```

---

## 3. Daftar Lengkap 54 Model Database

> **Catatan Model Skema Tanpa UI/API Aktif**: Terdapat **4 model** yang sudah tersedia di `prisma/schema.prisma` untuk perluasan di masa depan namun belum memiliki endpoint API atau UI aktif: `TaskComment` (`task_comments`), `InvitationSection` (`invitation_sections`), `WhatsappDeliveryEvent` (`whatsapp_delivery_events`), dan `EventResponsibility` (`event_responsibilities`).

### 3.1 Autentikasi & Profil Pengguna (4 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `User` (`users`) | `id` (UUID PK), `email` (String), `passwordHash` (String), `name` (String), `emailVerifiedAt` (DateTime?), `createdAt`, `updatedAt` | `@unique` pada `email`. Parent dari `UserProfile`, `AccountSession`, `AuthToken`, `WorkspaceMember`, dll. | Unique index `email` |
| `UserProfile` (`user_profiles`) | `id` (PK), `userId` (String), `phone`?, `avatarUrl`?, `bio`?, `timezone` (`Asia/Jakarta`), `locale` (`id-ID`), `createdAt`, `updatedAt` | `@unique` pada `userId` -> `users.id` (`onDelete: Cascade`). | Unique index `userId` |
| `AccountSession` (`account_sessions`) | `id` (PK), `userId`, `tokenHash`, `userAgent`?, `ipAddress`?, `expiresAt` (DateTime), `createdAt` | `@unique` pada `tokenHash`. FK `userId` -> `users.id` (`Cascade`). | `@@index([userId])`, `@@index([expiresAt])` |
| `AuthToken` (`auth_tokens`) | `id` (PK), `userId`, `type` (`EMAIL_VERIFY` \| `PASSWORD_RESET`), `tokenHash`, `expiresAt`, `usedAt`?, `createdAt` | `@unique` pada `tokenHash`. FK `userId` -> `users.id` (`Cascade`). | `@@index([userId, type])` |

### 3.2 Workspace & Kolaborasi Pasangan (3 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `WeddingWorkspace` (`wedding_workspaces`) | `id` (PK), `name`, `slug`, `currency` (`IDR`), `timezone` (`Asia/Jakarta`), `createdAt`, `updatedAt` | `@unique` pada `slug`. Root tenant untuk seluruh tabel privat. | Unique index `slug` |
| `WorkspaceMember` (`workspace_members`) | `id` (PK), `workspaceId`, `userId`, `role` (`OWNER` \| `PARTNER`), `joinedAt` | `@@unique([workspaceId, userId])`. FK `workspaceId` & `userId` (`Cascade`). | `@@index([userId])` |
| `WorkspaceInvitation` (`workspace_invitations`) | `id` (PK), `workspaceId`, `email`, `role` (`PARTNER`), `token`, `status`, `invitedById`, `expiresAt`, `acceptedAt`?, `createdAt` | `@unique` pada `token`. FK `workspaceId` & `invitedById` (`Cascade`). | `@@index([workspaceId, status])`, `@@index([email])` |

### 3.3 Profil Pernikahan & Agenda Kalender (2 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `WeddingProfile` (`wedding_profiles`) | `id` (PK), `workspaceId` (`@unique`), `partner1Name`, `partner2Name`, `partner1Phone`?, `partner2Phone`?, `partner1PhotoUrl`?, `partner2PhotoUrl`?, `weddingDate`?, `akadDate`?, `receptionDate`?, `venueName`?, `venueAddress`?, `city`?, `concept`?, `theme`?, `customs`?, `registrationType` (`KUA`), `estimatedGuests` (Int), `thankYouTemplate`?, `isArchived` (Boolean) | FK `workspaceId` -> `wedding_workspaces.id` (`Cascade`). | Unique index `workspaceId` |
| `WeddingEvent` (`wedding_events`) | `id` (PK), `workspaceId`, `title`, `description`?, `eventType`, `startAt` (DateTime), `endAt`?, `allDay` (Boolean), `location`?, `assignedTo`?, `status` (`SCHEDULED`), `notes`? | FK `workspaceId` (`Cascade`). | `@@index([workspaceId, startAt])` |

### 3.4 Checklist & Tugas (3 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `TaskCategory` (`task_categories`) | `id` (PK), `workspaceId`, `name`, `slug`, `sortOrder` (Int), `isDefault` (Boolean), `createdAt` | `@@unique([workspaceId, slug])`. FK `workspaceId` (`Cascade`). | `@@index([workspaceId, sortOrder])` |
| `Task` (`tasks`) | `id` (PK), `workspaceId`, `categoryId`?, `title`, `description`?, `priority` (`MEDIUM`), `status` (`TODO`), `dueDate`?, `assignedToId`?, `assignedLabel`?, `notes`?, `isTemplate`, `completedAt`?, `sortOrder` | FK `workspaceId` (`Cascade`), `categoryId` (`SetNull`), `assignedToId` (`SetNull`). | `@@index([workspaceId, status])`, `@@index([workspaceId, dueDate])`, `@@index([categoryId])` |
| `TaskComment` (`task_comments`) *(skema siap, belum aktif di UI)* | `id` (PK), `taskId`, `userId`, `content`, `createdAt` | FK `taskId` (`Cascade`), `userId` (`Cascade`). | `@@index([taskId])` |

### 3.5 Keuangan: Budget, Transaksi & Tabungan (5 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `Budget` (`budgets`) | `id` (PK), `workspaceId` (`@unique`), `totalBudget` (Int), `notes`?, `createdAt`, `updatedAt` | FK `workspaceId` (`Cascade`). | Unique index `workspaceId` |
| `BudgetCategory` (`budget_categories`) | `id` (PK), `workspaceId`, `name`, `slug`, `plannedAmount` (Int), `sortOrder` (Int), `isDefault` (Boolean) | `@@unique([workspaceId, slug])`. FK `workspaceId` (`Cascade`). | `@@index([workspaceId, sortOrder])` |
| `Transaction` (`transactions`) | `id` (PK), `workspaceId`, `budgetCategoryId`?, `type` (`EXPENSE` \| `INCOME`), `paymentType`, `paymentStatus`, `title`, `amount` (Int), `transactionDate`, `dueDate`?, `vendorId`?, `sourceModule`?, `sourceItemId`?, `notes`? | `@@unique([workspaceId, sourceModule, sourceItemId])` mencegah duplikasi transaksi sinkronisasi. FK `workspaceId` (`Cascade`), `budgetCategoryId` (`SetNull`), `vendorId` (`SetNull`). | `@@index([workspaceId, type, transactionDate])`, `@@index([budgetCategoryId])` |
| `SavingsGoal` (`savings_goals`) | `id` (PK), `workspaceId` (`@unique`), `targetAmount` (Int), `currentAmount` (Int), `monthlyTarget` (Int), `weeklyTarget` (Int) | FK `workspaceId` (`Cascade`). | Unique index `workspaceId` |
| `SavingsContribution` (`savings_contributions`) | `id` (PK), `workspaceId`, `savingsGoalId`, `userId`?, `contributor`, `amount` (Int), `contributedAt`, `notes`? | FK `workspaceId` (`Cascade`), `savingsGoalId` (`Cascade`), `userId` (`SetNull`). | `@@index([workspaceId, contributedAt])` |

### 3.6 Mahar & Seserahan (5 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `Dowry` (`dowries`) | `id` (PK), `workspaceId` (`@unique`), `notes`?, `createdAt`, `updatedAt` | FK `workspaceId` (`Cascade`). | Unique index `workspaceId` |
| `DowryItem` (`dowry_items`) | `id` (PK), `workspaceId`, `dowryId`, `name`, `category`, `description`?, `cashAmount` (Int?), `goldWeightGrams` (Float?), `estimatedPrice` (Int), `actualPrice` (Int), `purchaseDate`?, `purchaseStatus`, `preparationStatus`, `photoUrl`?, `syncToBudget` (Boolean), `notes`? | FK `workspaceId` (`Cascade`), `dowryId` (`Cascade`). | `@@index([workspaceId, purchaseStatus])` |
| `Hantaran` (`hantaran`) | `id` (PK), `workspaceId` (`@unique`), `notes`?, `createdAt`, `updatedAt` | FK `workspaceId` (`Cascade`). | Unique index `workspaceId` |
| `HantaranCategory` (`hantaran_categories`) | `id` (PK), `workspaceId`, `hantaranId`, `name`, `slug`, `sortOrder` (Int) | `@@unique([workspaceId, slug])`. FK `workspaceId` & `hantaranId` (`Cascade`). | Unique index `(workspaceId, slug)` |
| `HantaranItem` (`hantaran_items`) | `id` (PK), `workspaceId`, `hantaranId`, `categoryId`?, `name`, `quantity` (Int), `unit`, `estimatedPrice` (Int), `actualPrice` (Int), `photoUrl`?, `purchaseStatus`, `packagingStatus`, `syncToBudget` (Boolean), `notes`? | FK `workspaceId` & `hantaranId` (`Cascade`), `categoryId` (`SetNull`). | `@@index([workspaceId, purchaseStatus])` |

### 3.7 Vendor Privat (3 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `Vendor` (`vendors`) | `id` (PK), `workspaceId`, `name`, `category`, `contactPerson`?, `phone`?, `whatsapp`?, `address`?, `website`?, `packageDescription`?, `estimatedPrice` (Int), `negotiatedPrice` (Int), `bookingDate`?, `bookingStatus`, `notes`? | FK `workspaceId` (`Cascade`). | `@@index([workspaceId, category])`, `@@index([workspaceId, bookingStatus])` |
| `VendorPayment` (`vendor_payments`) | `id` (PK), `workspaceId`, `vendorId`, `title`, `paymentType`, `amount` (Int), `dueDate`?, `paidAt`?, `status`, `syncToBudget` (Boolean), `notes`? | FK `workspaceId` & `vendorId` (`Cascade`). | `@@index([workspaceId, status])`, `@@index([vendorId])` |
| `VendorContract` (`vendor_contracts`) | `id` (PK), `workspaceId`, `vendorId`, `title`, `fileId`?, `fileUrl`, `notes`?, `uploadedAt` | FK `workspaceId` & `vendorId` (`Cascade`). | `@@index([vendorId])` |

### 3.8 Tamu & RSVP (4 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `GuestGroup` (`guest_groups`) | `id` (PK), `workspaceId`, `name`, `side` (`SHARED`), `createdAt` | `@@unique([workspaceId, name])`. FK `workspaceId` (`Cascade`). | Unique index `(workspaceId, name)` |
| `Guest` (`guests`) | `id` (PK), `workspaceId`, `groupId`?, `name`, `category`, `phone`?, `whatsapp`?, `email`?, `invitedCount` (Int), `invitationStatus`, `rsvpStatus`, `attendingCount` (Int), `checkedIn` (Boolean), `checkedInAt`?, `dietaryRequirements`?, `notes`? | FK `workspaceId` (`Cascade`), `groupId` (`SetNull`). | `@@index([workspaceId, rsvpStatus])`, `@@index([workspaceId, category])` |
| `GuestInvitation` (`guest_invitations`) | `id` (PK), `workspaceId`, `guestId` (`@unique`), `token` (`@unique`), `qrPayload` (`@unique`), `openedAt`?, `openCount` (Int), `createdAt` | FK `workspaceId` & `guestId` (`Cascade`). | `@@index([workspaceId])` |
| `RsvpResponse` (`rsvp_responses`) | `id` (PK), `workspaceId`, `invitationId`?, `guestId`?, `guestName`, `phone`?, `status`, `attendingCount` (Int), `message`?, `submittedAt` | FK `workspaceId` (`Cascade`), `invitationId` (`SetNull`), `guestId` (`SetNull`). | `@@index([workspaceId, submittedAt])`, `@@index([invitationId])` |

### 3.9 Undangan Digital (5 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `InvitationTemplate` (`invitation_templates`) | `id` (PK), `code` (`@unique`), `name`, `description`, `previewColor`, `accentColor`, `fontHeading`, `fontBody` | Tabel global (tidak terikat `workspaceId`). | Unique index `code` |
| `Invitation` (`invitations`) | `id` (PK), `workspaceId` (`@unique`), `templateId`, `slug` (`@unique`), `isPublished` (Boolean), `publishedAt`?, `headline`?, `partner1FullName`, `partner1Parents`?, `partner1PhotoUrl`?, `partner2FullName`, `partner2Parents`?, `partner2PhotoUrl`?, `coverImageUrl`?, detail akad & resepsi, `googleMapsUrl`?, `loveStory`?, `musicUrl`?, `musicTitle`?, info bank & `qrisImageUrl`?, `closingMessage`? | FK `workspaceId` (`Cascade`), `templateId` -> `invitation_templates.id`. | Unique `workspaceId`, Unique `slug` |
| `InvitationSection` (`invitation_sections`) *(skema siap, belum aktif di UI)* | `id` (PK), `invitationId`, `sectionKey`, `title`, `content`?, `isVisible`, `sortOrder` | `@@unique([invitationId, sectionKey])`. FK `invitationId` (`Cascade`). | Unique `(invitationId, sectionKey)` |
| `InvitationMedia` (`invitation_media`) | `id` (PK), `invitationId`, `mediaType`, `url`, `caption`?, `sortOrder` | FK `invitationId` (`Cascade`). | `@@index([invitationId])` |
| `InvitationSettings` (`invitation_settings`) | `id` (PK), `invitationId` (`@unique`), `primaryColor`, `backgroundColor`, `fontHeading`, `fontBody`, 7 boolean toggle visibilitas & musik | FK `invitationId` (`Cascade`). | Unique `invitationId` |

### 3.10 Distribusi WhatsApp (5 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `InvitationMessageTemplate` (`invitation_message_templates`) | `id` (PK), `workspaceId`, `name`, `tone`, `body`, `isDefault` (Boolean) | FK `workspaceId` (`Cascade`). | `@@index([workspaceId])` |
| `InvitationToken` (`invitation_tokens`) | `id` (PK), `workspaceId`, `guestId`, `token` (`@unique`), `expiresAt`?, `lastUsedAt`? | FK `workspaceId` & `guestId` (`Cascade`). | `@@index([workspaceId, guestId])` |
| `InvitationDistributionLog` (`invitation_distribution_logs`) | `id` (PK), `workspaceId`, `guestId`, `channel`, `status`, `renderedMessage`, `clickToChatUrl`?, `sharedAt` | FK `workspaceId` & `guestId` (`Cascade`). | `@@index([workspaceId, sharedAt])`, `@@index([guestId])` |
| `WhatsappMessageQueue` (`whatsapp_message_queue`) | `id` (PK), `workspaceId`, `guestId`, `recipientPhone`, `messageBody`, `status`, `providerMessageId`?, `errorMessage`?, `scheduledAt`?, `sentAt`? | FK `workspaceId` & `guestId` (`Cascade`). | `@@index([workspaceId, status])` |
| `WhatsappDeliveryEvent` (`whatsapp_delivery_events`) *(skema siap, webhook belum ada)* | `id` (PK), `queueId`, `eventType`, `rawPayload`?, `occurredAt` | FK `queueId` (`Cascade`). | `@@index([queueId])` |

### 3.11 Seating, Dokumen, Busana, Cincin, Moodboard & Rundown (9 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `SeatingTable` (`seating_tables`) | `id` (PK), `workspaceId`, `eventType`, `name`, `shape`, `capacity` (Int), `posX`, `posY`, `notes`? | FK `workspaceId` (`Cascade`). | `@@index([workspaceId, eventType])` |
| `SeatingAssignment` (`seating_assignments`) | `id` (PK), `workspaceId`, `tableId`, `guestId`, `seatCount` (Int), `assignedAt` | `@@unique([tableId, guestId])`. FK `workspaceId`, `tableId`, `guestId` (`Cascade`). | `@@index([workspaceId])` |
| `WeddingDocument` (`wedding_documents`) | `id` (PK), `workspaceId`, `workflowType` (`KUA` \| `DUKCAPIL` \| `OTHER`), `name`, `description`?, `responsiblePerson`?, `deadline`?, `status`, `fileId`?, `fileUrl`?, `notes`?, `sortOrder` | FK `workspaceId` (`Cascade`). | `@@index([workspaceId, workflowType])` |
| `OutfitItem` (`outfit_items`) | `id` (PK), `workspaceId`, `personRole`, `wearerName`?, `attireStyle`, `name`, `size`?, `tailorName`?, `tailorPhone`?, `estimatedPrice`, `actualPrice`, `paymentStatus`, `deliveryStatus`, `photoUrl`?, `notes`? | FK `workspaceId` (`Cascade`). | `@@index([workspaceId, personRole])` |
| `OutfitSchedule` (`outfit_schedules`) | `id` (PK), `workspaceId`, `outfitId`, `title`, `scheduledAt`, `location`?, `status`, `notes`? | FK `workspaceId` & `outfitId` (`Cascade`). | `@@index([workspaceId, scheduledAt])` |
| `WeddingRing` (`wedding_rings`) | `id` (PK), `workspaceId`, `ownerLabel`, `material`, `metalType`, `designName`?, `ringSize`?, `engravingText`?, `vendorName`?, `estimatedPrice`, `actualPrice`, `purchaseStatus`, `deliveryStatus`, `photoUrl`?, `notes`? | FK `workspaceId` (`Cascade`). | `@@index([workspaceId])` |
| `MoodboardItem` (`moodboard_items`) | `id` (PK), `workspaceId`, `category`, `title`, `imageUrl`?, `colorHex`?, `sourceUrl`?, `notes`? | FK `workspaceId` (`Cascade`). | `@@index([workspaceId, category])` |
| `RundownItem` (`rundown_items`) | `id` (PK), `workspaceId`, `segment`, `title`, `startTime`, `endTime`, `location`?, `description`?, `responsiblePerson`?, `assignedPartner`?, `vendorContact`?, `checklistJson`?, `status`, `sortOrder` | FK `workspaceId` (`Cascade`). | `@@index([workspaceId, segment, sortOrder])` |
| `EventResponsibility` (`event_responsibilities`) *(skema siap, belum aktif di UI)* | `id` (PK), `rundownItemId`, `picName`, `role`, `phone`?, `isConfirmed` | FK `rundownItemId` (`Cascade`). | `@@index([rundownItemId])` |

### 3.12 File Storage, Galeri & Kolaborasi (6 Model)

| Model (Tabel) | Kolom Utama & Tipe | FK, Relasi & Constraint | Index |
| :--- | :--- | :--- | :--- |
| `StoredFile` (`stored_files`) | `id` (PK), `workspaceId`, `uploadedById`?, `module`, `originalName`, `storageKey` (`@unique`), `mimeType`, `sizeBytes` (Int), `isPublic` (Boolean), `createdAt` | FK `workspaceId` (`Cascade`), `uploadedById` (`SetNull`). | `@@index([workspaceId, module])` |
| `GalleryAlbum` (`gallery_albums`) | `id` (PK), `workspaceId`, `name`, `albumType`, `description`?, `coverUrl`? | FK `workspaceId` (`Cascade`). | `@@index([workspaceId])` |
| `GalleryPhoto` (`gallery_photos`) | `id` (PK), `workspaceId`, `albumId`, `fileId`?, `url`, `mediaType`, `caption`?, `createdAt` | FK `workspaceId` & `albumId` (`Cascade`). | `@@index([workspaceId, albumId])` |
| `Note` (`notes`) | `id` (PK), `workspaceId`, `authorId`?, `title`, `content`, `category`, `isPinned` (Boolean) | FK `workspaceId` (`Cascade`), `authorId` (`SetNull`). | `@@index([workspaceId, isPinned, updatedAt])` |
| `Notification` (`notifications`) | `id` (PK), `workspaceId`, `userId`?, `type`, `title`, `message`, `linkUrl`?, `isRead` (Boolean), `readAt`?, `createdAt` | FK `workspaceId` (`Cascade`), `userId` (`SetNull`). | `@@index([workspaceId, isRead, createdAt])` |
| `ActivityLog` (`activity_logs`) | `id` (PK), `workspaceId`, `userId`?, `action`, `entityType`, `entityId`?, `summary`, `createdAt` | FK `workspaceId` (`Cascade`), `userId` (`SetNull`). | `@@index([workspaceId, createdAt])` |

---

## 4. Isolasi Data Workspace

- Seluruh 49 model data pernikahan privat menyimpan `workspaceId` dan berelasi ke `WeddingWorkspace` dengan `onDelete: Cascade` (kecuali model anak tidak langsung seperti `TaskComment`, `InvitationSection`, `InvitationMedia`, `InvitationSettings`, `WhatsappDeliveryEvent`, dan `EventResponsibility` yang mewarisi isolasi melalui induknya).
- Penghapusan satu `WeddingWorkspace` otomatis menghapus seluruh data terkait secara berantai.
- Di kode server, akses data hanya dilakukan menggunakan `workspace.id` hasil resolusi sesi user pada tabel `workspace_members`.

---

## 5. Prosedur Migrasi, Seed & Backup/Restore

- **Validasi Skema**: `npx prisma validate`
- **Migrasi Pengembangan**: `npm run db:migrate` (migrasi awal tersedia di `prisma/migrations/20261130154859_init/migration.sql`)
- **Migrasi Produksi**: `npm run db:deploy` (`prisma migrate deploy`)
- **Seed Idempoten**: `npm run db:seed` (`tsx prisma/seed.ts` — mengisi 4 template undangan dan workspace demo `ahmad-nadia`)
- **Backup & Restore**: Gunakan `deploy/backup-sqlite.sh` (`sqlite3 ... ".backup ..."` + `PRAGMA integrity_check;`). Rincian prosedur restore dan strategi migrasi ke MySQL/PostgreSQL tersedia di [DEPLOYMENT.md](DEPLOYMENT.md) dan [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md).
