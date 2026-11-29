-- additive only: immutable financial facts from verified payment events

-- CreateTable
CREATE TABLE "PaymentEvent" (
    "id" TEXT NOT NULL,
    "stripeEventId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "stripeObjectId" TEXT NOT NULL,
    "chargeId" TEXT,
    "paymentIntentId" TEXT,
    "customerId" TEXT,
    "userId" TEXT,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'usd',
    "status" TEXT,
    "reason" TEXT,
    "feeCents" INTEGER,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentEvent_stripeEventId_key" ON "PaymentEvent"("stripeEventId");

-- CreateIndex
CREATE INDEX "PaymentEvent_kind_occurredAt_idx" ON "PaymentEvent"("kind", "occurredAt");

-- CreateIndex
CREATE INDEX "PaymentEvent_userId_occurredAt_idx" ON "PaymentEvent"("userId", "occurredAt");

-- CreateIndex
CREATE INDEX "PaymentEvent_chargeId_idx" ON "PaymentEvent"("chargeId");
