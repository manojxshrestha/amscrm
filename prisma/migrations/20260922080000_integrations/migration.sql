-- Phase 13: Website integration (webhook idempotency)

-- CreateTable
CREATE TABLE "webhook_events" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "signatureTs" INTEGER,
    "leadId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'accepted',
    "ip" TEXT,
    "payloadHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "webhook_events_idempotencyKey_key" ON "webhook_events"("idempotencyKey");
CREATE INDEX "webhook_events_createdAt_idx" ON "webhook_events"("createdAt");
CREATE INDEX "webhook_events_payloadHash_idx" ON "webhook_events"("payloadHash");
