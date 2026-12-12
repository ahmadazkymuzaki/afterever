-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_payment_webhook_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "payment_id" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'TRIPAY',
    "event_key" TEXT NOT NULL,
    "order_id" TEXT,
    "signature_valid" BOOLEAN NOT NULL DEFAULT false,
    "raw_payload" TEXT NOT NULL,
    "processed_status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "error_message" TEXT,
    "received_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" DATETIME,
    CONSTRAINT "payment_webhook_events_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_payment_webhook_events" ("error_message", "event_key", "id", "order_id", "payment_id", "processed_at", "processed_status", "provider", "raw_payload", "received_at", "signature_valid") SELECT "error_message", "event_key", "id", "order_id", "payment_id", "processed_at", "processed_status", "provider", "raw_payload", "received_at", "signature_valid" FROM "payment_webhook_events";
DROP TABLE "payment_webhook_events";
ALTER TABLE "new_payment_webhook_events" RENAME TO "payment_webhook_events";
CREATE UNIQUE INDEX "payment_webhook_events_event_key_key" ON "payment_webhook_events"("event_key");
CREATE INDEX "payment_webhook_events_provider_order_id_idx" ON "payment_webhook_events"("provider", "order_id");
CREATE TABLE "new_payments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspace_id" TEXT NOT NULL,
    "user_id" TEXT,
    "subscription_id" TEXT,
    "plan_id" TEXT NOT NULL,
    "coupon_id" TEXT,
    "order_id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'TRIPAY',
    "payment_method" TEXT NOT NULL,
    "payment_channel_name" TEXT,
    "payment_group" TEXT,
    "provider_transaction_id" TEXT,
    "provider_payment_url" TEXT,
    "va_number" TEXT,
    "qris_payload" TEXT,
    "qr_url" TEXT,
    "amount_idr" INTEGER NOT NULL,
    "discount_idr" INTEGER NOT NULL DEFAULT 0,
    "fee_merchant_idr" INTEGER NOT NULL DEFAULT 0,
    "fee_customer_idr" INTEGER NOT NULL DEFAULT 0,
    "total_fee_idr" INTEGER NOT NULL DEFAULT 0,
    "final_amount_idr" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'IDR',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paid_at" DATETIME,
    "expires_at" DATETIME,
    "instructions_json" TEXT,
    "metadata_json" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "payments_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "wedding_workspaces" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "payments_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "payments_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "payments_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_payments" ("amount_idr", "coupon_id", "created_at", "currency", "discount_idr", "expires_at", "final_amount_idr", "id", "idempotency_key", "metadata_json", "order_id", "paid_at", "payment_method", "plan_id", "provider", "provider_payment_url", "provider_transaction_id", "qris_payload", "status", "subscription_id", "updated_at", "user_id", "va_number", "workspace_id") SELECT "amount_idr", "coupon_id", "created_at", "currency", "discount_idr", "expires_at", "final_amount_idr", "id", "idempotency_key", "metadata_json", "order_id", "paid_at", "payment_method", "plan_id", "provider", "provider_payment_url", "provider_transaction_id", "qris_payload", "status", "subscription_id", "updated_at", "user_id", "va_number", "workspace_id" FROM "payments";
DROP TABLE "payments";
ALTER TABLE "new_payments" RENAME TO "payments";
CREATE UNIQUE INDEX "payments_order_id_key" ON "payments"("order_id");
CREATE UNIQUE INDEX "payments_idempotency_key_key" ON "payments"("idempotency_key");
CREATE UNIQUE INDEX "payments_provider_transaction_id_key" ON "payments"("provider_transaction_id");
CREATE INDEX "payments_workspace_id_created_at_idx" ON "payments"("workspace_id", "created_at");
CREATE INDEX "payments_status_provider_idx" ON "payments"("status", "provider");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
