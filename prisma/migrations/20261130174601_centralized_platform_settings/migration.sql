-- AlterTable
ALTER TABLE "users" ADD COLUMN "phone_verified_at" DATETIME;

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT,
    "channel" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 5,
    "expires_at" DATETIME NOT NULL,
    "consumed_at" DATETIME,
    "ip_address" TEXT,
    "delivery_log_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "otp_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "message_delivery_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "channel" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT,
    "status" TEXT NOT NULL,
    "provider_message_id" TEXT,
    "error_message" TEXT,
    "metadata_json" TEXT,
    "workspace_id" TEXT,
    "user_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_platform_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "description" TEXT,
    "is_secret" BOOLEAN NOT NULL DEFAULT false,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "value_type" TEXT NOT NULL DEFAULT 'STRING',
    "encrypted_value" TEXT,
    "masked_preview" TEXT,
    "updated_by_id" TEXT,
    "updated_at" DATETIME NOT NULL
);
INSERT INTO "new_platform_settings" ("category", "description", "id", "key", "updated_at", "value") SELECT "category", "description", "id", "key", "updated_at", "value" FROM "platform_settings";
DROP TABLE "platform_settings";
ALTER TABLE "new_platform_settings" RENAME TO "platform_settings";
CREATE UNIQUE INDEX "platform_settings_key_key" ON "platform_settings"("key");
CREATE INDEX "platform_settings_category_idx" ON "platform_settings"("category");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "otp_challenges_target_purpose_created_at_idx" ON "otp_challenges"("target", "purpose", "created_at");

-- CreateIndex
CREATE INDEX "otp_challenges_user_id_purpose_idx" ON "otp_challenges"("user_id", "purpose");

-- CreateIndex
CREATE INDEX "otp_challenges_expires_at_idx" ON "otp_challenges"("expires_at");

-- CreateIndex
CREATE INDEX "message_delivery_logs_channel_created_at_idx" ON "message_delivery_logs"("channel", "created_at");

-- CreateIndex
CREATE INDEX "message_delivery_logs_event_type_created_at_idx" ON "message_delivery_logs"("event_type", "created_at");

-- CreateIndex
CREATE INDEX "message_delivery_logs_status_idx" ON "message_delivery_logs"("status");
