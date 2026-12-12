-- CreateTable
CREATE TABLE "whatsapp_gateway_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL DEFAULT 'BAILEYS_QR',
    "status" TEXT NOT NULL DEFAULT 'DISCONNECTED',
    "desired_state" TEXT NOT NULL DEFAULT 'DISCONNECTED',
    "command_nonce" TEXT,
    "encrypted_qr" TEXT,
    "qr_expires_at" DATETIME,
    "connected_phone" TEXT,
    "connected_name" TEXT,
    "last_connected_at" DATETIME,
    "last_disconnected_at" DATETIME,
    "last_disconnect_reason" TEXT,
    "reconnect_attempts" INTEGER NOT NULL DEFAULT 0,
    "worker_heartbeat_at" DATETIME,
    "worker_pid" INTEGER,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "whatsapp_outbound_queue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "event_type" TEXT NOT NULL,
    "recipient_phone" TEXT NOT NULL,
    "encrypted_payload" TEXT NOT NULL,
    "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 3,
    "next_attempt_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "provider_message_id" TEXT,
    "error_message" TEXT,
    "delivery_log_id" TEXT,
    "workspace_id" TEXT,
    "user_id" TEXT,
    "sent_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "whatsapp_outbound_queue_status_next_attempt_at_idx" ON "whatsapp_outbound_queue"("status", "next_attempt_at");

-- CreateIndex
CREATE INDEX "whatsapp_outbound_queue_created_at_idx" ON "whatsapp_outbound_queue"("created_at");
