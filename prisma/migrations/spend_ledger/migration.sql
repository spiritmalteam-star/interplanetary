-- additive only: what the house pays its providers (src/lib/server/spend). No existing table is touched.
CREATE TABLE "SpendDay" (
    "day" TEXT NOT NULL,
    "committedMicro" BIGINT NOT NULL DEFAULT 0,
    "heldMicro" BIGINT NOT NULL DEFAULT 0,
    "textMicro" BIGINT NOT NULL DEFAULT 0,
    "imageMicro" BIGINT NOT NULL DEFAULT 0,
    "musicMicro" BIGINT NOT NULL DEFAULT 0,
    "asrMicro" BIGINT NOT NULL DEFAULT 0,
    "ttsMicro" BIGINT NOT NULL DEFAULT 0,
    "liveMicro" BIGINT NOT NULL DEFAULT 0,
    "externalMicro" BIGINT NOT NULL DEFAULT 0,
    "refused" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SpendDay_pkey" PRIMARY KEY ("day")
);

CREATE TABLE "SpendEntry" (
    "id" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "userId" TEXT,
    "requestId" TEXT,
    "status" TEXT NOT NULL,
    "estimateMicro" BIGINT NOT NULL,
    "costMicro" BIGINT,
    "basis" TEXT,
    "units" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "SpendEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProviderBill" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "periodStart" TEXT NOT NULL,
    "periodEnd" TEXT NOT NULL,
    "amountMicro" BIGINT NOT NULL,
    "note" TEXT,
    "enteredBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProviderBill_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SpendEntry_day_kind_idx" ON "SpendEntry"("day", "kind");
CREATE INDEX "SpendEntry_status_expiresAt_idx" ON "SpendEntry"("status", "expiresAt");
CREATE INDEX "SpendEntry_userId_idx" ON "SpendEntry"("userId");
CREATE INDEX "ProviderBill_provider_periodStart_idx" ON "ProviderBill"("provider", "periodStart");
