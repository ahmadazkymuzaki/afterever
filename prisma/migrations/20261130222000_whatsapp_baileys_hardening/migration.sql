-- AlterTable
ALTER TABLE "whatsapp_gateway_sessions" ADD COLUMN "lease_expires_at" DATETIME;
ALTER TABLE "whatsapp_gateway_sessions" ADD COLUMN "lease_owner" TEXT;

-- AlterTable
ALTER TABLE "whatsapp_outbound_queue" ADD COLUMN "expires_at" DATETIME;
ALTER TABLE "whatsapp_outbound_queue" ADD COLUMN "idempotency_key" TEXT;
ALTER TABLE "whatsapp_outbound_queue" ADD COLUMN "otp_challenge_id" TEXT;
ALTER TABLE "whatsapp_outbound_queue" ADD COLUMN "processing_started_at" DATETIME;
ALTER TABLE "whatsapp_outbound_queue" ADD COLUMN "sent_confirmed_at" DATETIME;

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_outbound_queue_idempotency_key_key" ON "whatsapp_outbound_queue"("idempotency_key");

-- CreateIndex
CREATE INDEX "whatsapp_outbound_queue_status_processing_started_at_idx" ON "whatsapp_outbound_queue"("status", "processing_started_at");

-- CreateIndex
CREATE INDEX "whatsapp_outbound_queue_expires_at_idx" ON "whatsapp_outbound_queue"("expires_at");
