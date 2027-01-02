-- CreateTable
CREATE TABLE "platform_demo_assets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "uploaded_by_id" TEXT,
    "original_name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "template_demo_configs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "template_code" TEXT NOT NULL,
    "cover_image_url" TEXT,
    "thumbnail_url" TEXT,
    "partner_1_photo_url" TEXT,
    "partner_2_photo_url" TEXT,
    "story_1_photo_url" TEXT,
    "story_2_photo_url" TEXT,
    "qris_image_url" TEXT,
    "gallery_json" TEXT,
    "updated_by_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_demo_assets_storage_key_key" ON "platform_demo_assets"("storage_key");

-- CreateIndex
CREATE INDEX "platform_demo_assets_created_at_idx" ON "platform_demo_assets"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "template_demo_configs_template_code_key" ON "template_demo_configs"("template_code");
