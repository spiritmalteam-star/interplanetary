-- additive only: SHADOW pricing. The price the founder's law (2x provider cost) WOULD charge,
-- recorded beside every usage row. Nothing is billed from these columns; null = not computed.
ALTER TABLE "UsageEvent" ADD COLUMN "priceMicroUsd" INTEGER;
ALTER TABLE "UsageEvent" ADD COLUMN "shadowMicroCredits" INTEGER;
ALTER TABLE "UsageEvent" ADD COLUMN "mechanism" TEXT;
