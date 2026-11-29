-- additive only: durable music generation + checkout ledger (new tables, no existing table touched)

-- CreateTable
CREATE TABLE "MusicGenerationJob" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "userId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'rendering',
    "mode" TEXT NOT NULL,
    "intention" TEXT NOT NULL,
    "civilization" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "style" TEXT,
    "lyrics" TEXT,
    "notes" TEXT,
    "trackCount" INTEGER NOT NULL,
    "chargedCount" INTEGER NOT NULL DEFAULT 0,
    "chargedIndexes" JSONB NOT NULL DEFAULT '[]',
    "error" TEXT,
    "hiddenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MusicGenerationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MusicGenerationTrack" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "title" TEXT,
    "taskId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "audioUrl" TEXT,
    "durationMs" INTEGER,
    "chargeRef" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MusicGenerationTrack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentLedger" (
    "id" TEXT NOT NULL,
    "visitorId" TEXT NOT NULL,
    "userId" TEXT,
    "provider" TEXT NOT NULL,
    "providerRef" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "coinsCredited" INTEGER NOT NULL DEFAULT 0,
    "planId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'created',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MusicGenerationJob_visitorId_hiddenAt_createdAt_idx" ON "MusicGenerationJob"("visitorId", "hiddenAt", "createdAt");

-- CreateIndex
CREATE INDEX "MusicGenerationJob_status_updatedAt_idx" ON "MusicGenerationJob"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "MusicGenerationTrack_jobId_status_idx" ON "MusicGenerationTrack"("jobId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "MusicGenerationTrack_jobId_index_key" ON "MusicGenerationTrack"("jobId", "index");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentLedger_providerRef_key" ON "PaymentLedger"("providerRef");

-- CreateIndex
CREATE INDEX "PaymentLedger_userId_createdAt_idx" ON "PaymentLedger"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentLedger_status_createdAt_idx" ON "PaymentLedger"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "MusicGenerationTrack" ADD CONSTRAINT "MusicGenerationTrack_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "MusicGenerationJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
