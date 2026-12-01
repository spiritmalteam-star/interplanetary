-- additive only: provider-reported token detail + cost estimate on UsageEvent; versioned provider prices

-- AlterTable
ALTER TABLE "UsageEvent" ADD COLUMN "cachedTokens" INTEGER;
ALTER TABLE "UsageEvent" ADD COLUMN "reasoningTokens" INTEGER;
ALTER TABLE "UsageEvent" ADD COLUMN "tokensSource" TEXT;
ALTER TABLE "UsageEvent" ADD COLUMN "pricingVersionId" TEXT;
ALTER TABLE "UsageEvent" ADD COLUMN "estCostMicro" INTEGER;

-- CreateTable
CREATE TABLE "ProviderPriceVersion" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "inputPerMtokMicro" INTEGER NOT NULL,
    "outputPerMtokMicro" INTEGER NOT NULL,
    "cachedInputPerMtokMicro" INTEGER,
    "reasoningPerMtokMicro" INTEGER,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL,
    "note" TEXT,
    "enteredBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProviderPriceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProviderPriceVersion_provider_model_effectiveFrom_idx" ON "ProviderPriceVersion"("provider", "model", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderPriceVersion_provider_model_version_key" ON "ProviderPriceVersion"("provider", "model", "version");
