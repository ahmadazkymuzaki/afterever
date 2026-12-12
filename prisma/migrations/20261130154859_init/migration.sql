-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email_verified_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "phone" TEXT,
    "avatar_url" TEXT,
    "bio" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    "locale" TEXT NOT NULL DEFAULT 'id-ID',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "account_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "expires_at" DATETIME NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "account_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "auth_tokens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" DATETIME NOT NULL,
    "used_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "auth_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "wedding_workspaces" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'IDR',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "workspace_members" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'OWNER',
    "joined_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workspace_members_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "workspace_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "workspace_invitations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'PARTNER',
    "token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "invited_by_id" TEXT NOT NULL,
    "expires_at" DATETIME NOT NULL,
    "accepted_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workspace_invitations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "workspace_invitations_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "wedding_profiles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "partner_1_name" TEXT NOT NULL,
    "partner_2_name" TEXT NOT NULL,
    "partner_1_phone" TEXT,
    "partner_2_phone" TEXT,
    "partner_1_photo_url" TEXT,
    "partner_2_photo_url" TEXT,
    "wedding_date" DATETIME,
    "akad_date" DATETIME,
    "reception_date" DATETIME,
    "venue_name" TEXT,
    "venue_address" TEXT,
    "city" TEXT,
    "concept" TEXT,
    "theme" TEXT,
    "customs" TEXT,
    "registration_type" TEXT NOT NULL DEFAULT 'KUA',
    "estimated_guests" INTEGER NOT NULL DEFAULT 200,
    "thank_you_template" TEXT,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "wedding_profiles_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "wedding_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "event_type" TEXT NOT NULL DEFAULT 'CUSTOM',
    "start_at" DATETIME NOT NULL,
    "end_at" DATETIME,
    "all_day" BOOLEAN NOT NULL DEFAULT false,
    "location" TEXT,
    "assigned_to" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "wedding_events_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "task_categories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "task_categories_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "category_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "due_date" DATETIME,
    "assigned_to_id" TEXT,
    "assigned_label" TEXT,
    "notes" TEXT,
    "is_template" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" DATETIME,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "tasks_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tasks_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "task_categories" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "task_comments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "task_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "task_comments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "task_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "total_budget" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "budgets_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "budget_categories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "planned_amount" INTEGER NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "budget_categories_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "budget_category_id" TEXT,
    "type" TEXT NOT NULL DEFAULT 'EXPENSE',
    "payment_type" TEXT NOT NULL DEFAULT 'FULL',
    "payment_status" TEXT NOT NULL DEFAULT 'PAID',
    "title" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "transaction_date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" DATETIME,
    "vendor_id" TEXT,
    "source_module" TEXT,
    "source_item_id" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "transactions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transactions_budget_category_id_fkey" FOREIGN KEY ("budget_category_id") REFERENCES "budget_categories" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "transactions_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "savings_goals" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "target_amount" INTEGER NOT NULL DEFAULT 0,
    "current_amount" INTEGER NOT NULL DEFAULT 0,
    "monthly_target" INTEGER NOT NULL DEFAULT 0,
    "weekly_target" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "savings_goals_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "savings_contributions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "savings_goal_id" TEXT NOT NULL,
    "user_id" TEXT,
    "contributor" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "contributed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "savings_contributions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "savings_contributions_savings_goal_id_fkey" FOREIGN KEY ("savings_goal_id") REFERENCES "savings_goals" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "savings_contributions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "dowries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "dowries_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "dowry_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "dowry_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'CUSTOM',
    "description" TEXT,
    "cash_amount" INTEGER,
    "gold_weight_grams" REAL,
    "estimated_price" INTEGER NOT NULL DEFAULT 0,
    "actual_price" INTEGER NOT NULL DEFAULT 0,
    "purchase_date" DATETIME,
    "purchase_status" TEXT NOT NULL DEFAULT 'PLANNED',
    "preparation_status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "photo_url" TEXT,
    "sync_to_budget" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "dowry_items_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "dowry_items_dowry_id_fkey" FOREIGN KEY ("dowry_id") REFERENCES "dowries" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "hantaran" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "hantaran_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "hantaran_categories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "hantaran_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hantaran_categories_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hantaran_categories_hantaran_id_fkey" FOREIGN KEY ("hantaran_id") REFERENCES "hantaran" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "hantaran_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "hantaran_id" TEXT NOT NULL,
    "category_id" TEXT,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'pcs',
    "estimated_price" INTEGER NOT NULL DEFAULT 0,
    "actual_price" INTEGER NOT NULL DEFAULT 0,
    "photo_url" TEXT,
    "purchase_status" TEXT NOT NULL DEFAULT 'PLANNED',
    "packaging_status" TEXT NOT NULL DEFAULT 'UNPACKAGED',
    "sync_to_budget" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "hantaran_items_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hantaran_items_hantaran_id_fkey" FOREIGN KEY ("hantaran_id") REFERENCES "hantaran" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hantaran_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "hantaran_categories" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "vendors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "contact_person" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "address" TEXT,
    "website" TEXT,
    "package_description" TEXT,
    "estimated_price" INTEGER NOT NULL DEFAULT 0,
    "negotiated_price" INTEGER NOT NULL DEFAULT 0,
    "booking_date" DATETIME,
    "booking_status" TEXT NOT NULL DEFAULT 'RESEARCHING',
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "vendors_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "vendor_payments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "vendor_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "payment_type" TEXT NOT NULL DEFAULT 'DP',
    "amount" INTEGER NOT NULL,
    "due_date" DATETIME,
    "paid_at" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "sync_to_budget" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "vendor_payments_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "vendor_payments_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "vendor_contracts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "vendor_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "file_id" TEXT,
    "file_url" TEXT NOT NULL,
    "notes" TEXT,
    "uploaded_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vendor_contracts_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "vendor_contracts_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "guest_groups" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "side" TEXT NOT NULL DEFAULT 'SHARED',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "guest_groups_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "guests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "group_id" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'FRIEND',
    "phone" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "invited_count" INTEGER NOT NULL DEFAULT 1,
    "invitation_status" TEXT NOT NULL DEFAULT 'NOT_SENT',
    "rsvp_status" TEXT NOT NULL DEFAULT 'PENDING',
    "attending_count" INTEGER NOT NULL DEFAULT 0,
    "checked_in" BOOLEAN NOT NULL DEFAULT false,
    "checked_in_at" DATETIME,
    "dietary_requirements" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "guests_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "guests_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "guest_groups" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "guest_invitations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "qr_payload" TEXT NOT NULL,
    "opened_at" DATETIME,
    "open_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "guest_invitations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "guest_invitations_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rsvp_responses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "invitation_id" TEXT,
    "guest_id" TEXT,
    "guest_name" TEXT NOT NULL,
    "phone" TEXT,
    "status" TEXT NOT NULL,
    "attending_count" INTEGER NOT NULL DEFAULT 1,
    "message" TEXT,
    "submitted_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "rsvp_responses_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "rsvp_responses_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "rsvp_responses_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invitation_templates" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "preview_color" TEXT NOT NULL,
    "accent_color" TEXT NOT NULL,
    "font_heading" TEXT NOT NULL,
    "font_body" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "invitations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" DATETIME,
    "headline" TEXT,
    "partner_1_full_name" TEXT NOT NULL,
    "partner_1_parents" TEXT,
    "partner_1_photo_url" TEXT,
    "partner_2_full_name" TEXT NOT NULL,
    "partner_2_parents" TEXT,
    "partner_2_photo_url" TEXT,
    "cover_image_url" TEXT,
    "akad_title" TEXT NOT NULL DEFAULT 'Akad Nikah',
    "akad_date" DATETIME,
    "akad_time" TEXT,
    "akad_venue" TEXT,
    "akad_address" TEXT,
    "reception_title" TEXT NOT NULL DEFAULT 'Resepsi Pernikahan',
    "reception_date" DATETIME,
    "reception_time" TEXT,
    "reception_venue" TEXT,
    "reception_address" TEXT,
    "google_maps_url" TEXT,
    "love_story" TEXT,
    "music_url" TEXT,
    "music_title" TEXT,
    "bank_name" TEXT,
    "bank_account_no" TEXT,
    "bank_account_name" TEXT,
    "qris_image_url" TEXT,
    "closing_message" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "invitations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invitations_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "invitation_templates" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invitation_sections" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invitation_id" TEXT NOT NULL,
    "section_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "invitation_sections_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invitation_media" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invitation_id" TEXT NOT NULL,
    "media_type" TEXT NOT NULL DEFAULT 'GALLERY',
    "url" TEXT NOT NULL,
    "caption" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invitation_media_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invitation_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invitation_id" TEXT NOT NULL,
    "primary_color" TEXT NOT NULL DEFAULT '#5C7C67',
    "background_color" TEXT NOT NULL DEFAULT '#FAF8F5',
    "font_heading" TEXT NOT NULL DEFAULT 'Cormorant Garamond',
    "font_body" TEXT NOT NULL DEFAULT 'Plus Jakarta Sans',
    "show_countdown" BOOLEAN NOT NULL DEFAULT true,
    "show_gallery" BOOLEAN NOT NULL DEFAULT true,
    "show_love_story" BOOLEAN NOT NULL DEFAULT true,
    "show_digital_gift" BOOLEAN NOT NULL DEFAULT true,
    "show_rsvp" BOOLEAN NOT NULL DEFAULT true,
    "show_guestbook" BOOLEAN NOT NULL DEFAULT true,
    "enable_music" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "invitation_settings_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invitation_message_templates" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tone" TEXT NOT NULL DEFAULT 'FORMAL',
    "body" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "invitation_message_templates_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invitation_tokens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" DATETIME,
    "last_used_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invitation_tokens_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invitation_tokens_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "invitation_distribution_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'WHATSAPP_CLICK_TO_CHAT',
    "status" TEXT NOT NULL DEFAULT 'SHARED_BY_USER',
    "rendered_message" TEXT NOT NULL,
    "click_to_chat_url" TEXT,
    "shared_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invitation_distribution_logs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invitation_distribution_logs_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "whatsapp_message_queue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "recipient_phone" TEXT NOT NULL,
    "message_body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "provider_message_id" TEXT,
    "error_message" TEXT,
    "scheduled_at" DATETIME,
    "sent_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "whatsapp_message_queue_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "whatsapp_message_queue_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "whatsapp_delivery_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "queue_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "raw_payload" TEXT,
    "occurred_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "whatsapp_delivery_events_queue_id_fkey" FOREIGN KEY ("queue_id") REFERENCES "whatsapp_message_queue" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "seating_tables" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL DEFAULT 'RECEPTION',
    "name" TEXT NOT NULL,
    "shape" TEXT NOT NULL DEFAULT 'ROUND',
    "capacity" INTEGER NOT NULL DEFAULT 8,
    "pos_x" INTEGER NOT NULL DEFAULT 0,
    "pos_y" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "seating_tables_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "seating_assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "table_id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "seat_count" INTEGER NOT NULL DEFAULT 1,
    "assigned_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seating_assignments_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "seating_assignments_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "seating_tables" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "seating_assignments_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "wedding_documents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "workflow_type" TEXT NOT NULL DEFAULT 'KUA',
    "name" TEXT NOT NULL,
    "description" TEXT,
    "responsible_person" TEXT,
    "deadline" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "file_id" TEXT,
    "file_url" TEXT,
    "notes" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "wedding_documents_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "outfit_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "person_role" TEXT NOT NULL DEFAULT 'BRIDE',
    "wearer_name" TEXT,
    "attire_style" TEXT NOT NULL DEFAULT 'TRADITIONAL',
    "name" TEXT NOT NULL,
    "size" TEXT,
    "tailor_name" TEXT,
    "tailor_phone" TEXT,
    "estimated_price" INTEGER NOT NULL DEFAULT 0,
    "actual_price" INTEGER NOT NULL DEFAULT 0,
    "payment_status" TEXT NOT NULL DEFAULT 'UNPAID',
    "delivery_status" TEXT NOT NULL DEFAULT 'DESIGNING',
    "photo_url" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "outfit_items_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "outfit_schedules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "outfit_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "scheduled_at" DATETIME NOT NULL,
    "location" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "outfit_schedules_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "outfit_schedules_outfit_id_fkey" FOREIGN KEY ("outfit_id") REFERENCES "outfit_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "wedding_rings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "owner_label" TEXT NOT NULL DEFAULT 'COUPLE',
    "material" TEXT NOT NULL,
    "metal_type" TEXT NOT NULL,
    "design_name" TEXT,
    "ring_size" TEXT,
    "engraving_text" TEXT,
    "vendor_name" TEXT,
    "estimated_price" INTEGER NOT NULL DEFAULT 0,
    "actual_price" INTEGER NOT NULL DEFAULT 0,
    "purchase_status" TEXT NOT NULL DEFAULT 'PLANNED',
    "delivery_status" TEXT NOT NULL DEFAULT 'NOT_ORDERED',
    "photo_url" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "wedding_rings_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "moodboard_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'DECORATION',
    "title" TEXT NOT NULL,
    "image_url" TEXT,
    "color_hex" TEXT,
    "source_url" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "moodboard_items_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rundown_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "segment" TEXT NOT NULL DEFAULT 'AKAD',
    "title" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "location" TEXT,
    "description" TEXT,
    "responsible_person" TEXT,
    "assigned_partner" TEXT,
    "vendor_contact" TEXT,
    "checklist_json" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "rundown_items_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "event_responsibilities" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rundown_item_id" TEXT NOT NULL,
    "pic_name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "phone" TEXT,
    "is_confirmed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "event_responsibilities_rundown_item_id_fkey" FOREIGN KEY ("rundown_item_id") REFERENCES "rundown_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "stored_files" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "uploaded_by_id" TEXT,
    "module" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stored_files_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stored_files_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "gallery_albums" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "album_type" TEXT NOT NULL DEFAULT 'PREPARATION',
    "description" TEXT,
    "cover_url" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "gallery_albums_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "gallery_photos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "album_id" TEXT NOT NULL,
    "file_id" TEXT,
    "url" TEXT NOT NULL,
    "media_type" TEXT NOT NULL DEFAULT 'IMAGE',
    "caption" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "gallery_photos_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "gallery_photos_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "gallery_albums" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "author_id" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'IDEA',
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "notes_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "user_id" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "link_url" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "summary" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "activity_logs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_user_id_key" ON "user_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "account_sessions_token_hash_key" ON "account_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "account_sessions_user_id_idx" ON "account_sessions"("user_id");

-- CreateIndex
CREATE INDEX "account_sessions_expires_at_idx" ON "account_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_token_hash_key" ON "auth_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "auth_tokens_user_id_type_idx" ON "auth_tokens"("user_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "wedding_workspaces_slug_key" ON "wedding_workspaces"("slug");

-- CreateIndex
CREATE INDEX "workspace_members_user_id_idx" ON "workspace_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_members_workspace_id_user_id_key" ON "workspace_members"("workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_invitations_token_key" ON "workspace_invitations"("token");

-- CreateIndex
CREATE INDEX "workspace_invitations_workspace_id_status_idx" ON "workspace_invitations"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "workspace_invitations_email_idx" ON "workspace_invitations"("email");

-- CreateIndex
CREATE UNIQUE INDEX "wedding_profiles_workspace_id_key" ON "wedding_profiles"("workspace_id");

-- CreateIndex
CREATE INDEX "wedding_events_workspace_id_start_at_idx" ON "wedding_events"("workspace_id", "start_at");

-- CreateIndex
CREATE INDEX "task_categories_workspace_id_sort_order_idx" ON "task_categories"("workspace_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "task_categories_workspace_id_slug_key" ON "task_categories"("workspace_id", "slug");

-- CreateIndex
CREATE INDEX "tasks_workspace_id_status_idx" ON "tasks"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "tasks_workspace_id_due_date_idx" ON "tasks"("workspace_id", "due_date");

-- CreateIndex
CREATE INDEX "tasks_category_id_idx" ON "tasks"("category_id");

-- CreateIndex
CREATE INDEX "task_comments_task_id_idx" ON "task_comments"("task_id");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_workspace_id_key" ON "budgets"("workspace_id");

-- CreateIndex
CREATE INDEX "budget_categories_workspace_id_sort_order_idx" ON "budget_categories"("workspace_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "budget_categories_workspace_id_slug_key" ON "budget_categories"("workspace_id", "slug");

-- CreateIndex
CREATE INDEX "transactions_workspace_id_type_transaction_date_idx" ON "transactions"("workspace_id", "type", "transaction_date");

-- CreateIndex
CREATE INDEX "transactions_budget_category_id_idx" ON "transactions"("budget_category_id");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_workspace_id_source_module_source_item_id_key" ON "transactions"("workspace_id", "source_module", "source_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "savings_goals_workspace_id_key" ON "savings_goals"("workspace_id");

-- CreateIndex
CREATE INDEX "savings_contributions_workspace_id_contributed_at_idx" ON "savings_contributions"("workspace_id", "contributed_at");

-- CreateIndex
CREATE UNIQUE INDEX "dowries_workspace_id_key" ON "dowries"("workspace_id");

-- CreateIndex
CREATE INDEX "dowry_items_workspace_id_purchase_status_idx" ON "dowry_items"("workspace_id", "purchase_status");

-- CreateIndex
CREATE UNIQUE INDEX "hantaran_workspace_id_key" ON "hantaran"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "hantaran_categories_workspace_id_slug_key" ON "hantaran_categories"("workspace_id", "slug");

-- CreateIndex
CREATE INDEX "hantaran_items_workspace_id_purchase_status_idx" ON "hantaran_items"("workspace_id", "purchase_status");

-- CreateIndex
CREATE INDEX "vendors_workspace_id_category_idx" ON "vendors"("workspace_id", "category");

-- CreateIndex
CREATE INDEX "vendors_workspace_id_booking_status_idx" ON "vendors"("workspace_id", "booking_status");

-- CreateIndex
CREATE INDEX "vendor_payments_workspace_id_status_idx" ON "vendor_payments"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "vendor_payments_vendor_id_idx" ON "vendor_payments"("vendor_id");

-- CreateIndex
CREATE INDEX "vendor_contracts_vendor_id_idx" ON "vendor_contracts"("vendor_id");

-- CreateIndex
CREATE UNIQUE INDEX "guest_groups_workspace_id_name_key" ON "guest_groups"("workspace_id", "name");

-- CreateIndex
CREATE INDEX "guests_workspace_id_rsvp_status_idx" ON "guests"("workspace_id", "rsvp_status");

-- CreateIndex
CREATE INDEX "guests_workspace_id_category_idx" ON "guests"("workspace_id", "category");

-- CreateIndex
CREATE UNIQUE INDEX "guest_invitations_guest_id_key" ON "guest_invitations"("guest_id");

-- CreateIndex
CREATE UNIQUE INDEX "guest_invitations_token_key" ON "guest_invitations"("token");

-- CreateIndex
CREATE UNIQUE INDEX "guest_invitations_qr_payload_key" ON "guest_invitations"("qr_payload");

-- CreateIndex
CREATE INDEX "guest_invitations_workspace_id_idx" ON "guest_invitations"("workspace_id");

-- CreateIndex
CREATE INDEX "rsvp_responses_workspace_id_submitted_at_idx" ON "rsvp_responses"("workspace_id", "submitted_at");

-- CreateIndex
CREATE INDEX "rsvp_responses_invitation_id_idx" ON "rsvp_responses"("invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_templates_code_key" ON "invitation_templates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_workspace_id_key" ON "invitations"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_slug_key" ON "invitations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_sections_invitation_id_section_key_key" ON "invitation_sections"("invitation_id", "section_key");

-- CreateIndex
CREATE INDEX "invitation_media_invitation_id_idx" ON "invitation_media"("invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_settings_invitation_id_key" ON "invitation_settings"("invitation_id");

-- CreateIndex
CREATE INDEX "invitation_message_templates_workspace_id_idx" ON "invitation_message_templates"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_tokens_token_key" ON "invitation_tokens"("token");

-- CreateIndex
CREATE INDEX "invitation_tokens_workspace_id_guest_id_idx" ON "invitation_tokens"("workspace_id", "guest_id");

-- CreateIndex
CREATE INDEX "invitation_distribution_logs_workspace_id_shared_at_idx" ON "invitation_distribution_logs"("workspace_id", "shared_at");

-- CreateIndex
CREATE INDEX "invitation_distribution_logs_guest_id_idx" ON "invitation_distribution_logs"("guest_id");

-- CreateIndex
CREATE INDEX "whatsapp_message_queue_workspace_id_status_idx" ON "whatsapp_message_queue"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "whatsapp_delivery_events_queue_id_idx" ON "whatsapp_delivery_events"("queue_id");

-- CreateIndex
CREATE INDEX "seating_tables_workspace_id_event_type_idx" ON "seating_tables"("workspace_id", "event_type");

-- CreateIndex
CREATE INDEX "seating_assignments_workspace_id_idx" ON "seating_assignments"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "seating_assignments_table_id_guest_id_key" ON "seating_assignments"("table_id", "guest_id");

-- CreateIndex
CREATE INDEX "wedding_documents_workspace_id_workflow_type_idx" ON "wedding_documents"("workspace_id", "workflow_type");

-- CreateIndex
CREATE INDEX "outfit_items_workspace_id_person_role_idx" ON "outfit_items"("workspace_id", "person_role");

-- CreateIndex
CREATE INDEX "outfit_schedules_workspace_id_scheduled_at_idx" ON "outfit_schedules"("workspace_id", "scheduled_at");

-- CreateIndex
CREATE INDEX "wedding_rings_workspace_id_idx" ON "wedding_rings"("workspace_id");

-- CreateIndex
CREATE INDEX "moodboard_items_workspace_id_category_idx" ON "moodboard_items"("workspace_id", "category");

-- CreateIndex
CREATE INDEX "rundown_items_workspace_id_segment_sort_order_idx" ON "rundown_items"("workspace_id", "segment", "sort_order");

-- CreateIndex
CREATE INDEX "event_responsibilities_rundown_item_id_idx" ON "event_responsibilities"("rundown_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "stored_files_storage_key_key" ON "stored_files"("storage_key");

-- CreateIndex
CREATE INDEX "stored_files_workspace_id_module_idx" ON "stored_files"("workspace_id", "module");

-- CreateIndex
CREATE INDEX "gallery_albums_workspace_id_idx" ON "gallery_albums"("workspace_id");

-- CreateIndex
CREATE INDEX "gallery_photos_workspace_id_album_id_idx" ON "gallery_photos"("workspace_id", "album_id");

-- CreateIndex
CREATE INDEX "notes_workspace_id_is_pinned_updated_at_idx" ON "notes"("workspace_id", "is_pinned", "updated_at");

-- CreateIndex
CREATE INDEX "notifications_workspace_id_is_read_created_at_idx" ON "notifications"("workspace_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX "activity_logs_workspace_id_created_at_idx" ON "activity_logs"("workspace_id", "created_at");
