-- additive only: processor fees (read-only sync) and the refund-recovery review queue

-- CreateTable
CREATE TABLE "PaymentFee" (
    "id" TEXT NOT NULL,
    "objectId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "checkoutSessionId" TEXT,
    "paymentIntentId" TEXT,
    "userId" TEXT,
    "grossCents" INTEGER,
    "feeCents" INTEGER,
    "netCents" INTEGER,
    "currency" TEXT,
    "settlementCurrency" TEXT,
    "exchangeRate" TEXT,
    "feeBreakdown" JSONB,
    "status" TEXT NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentFee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefundReconciliation" (
    "id" TEXT NOT NULL,
    "stripeEventId" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "checkoutSessionId" TEXT,
    "userId" TEXT,
    "grantedCredits" INTEGER NOT NULL,
    "purchaseCents" INTEGER NOT NULL,
    "refundedCumulativeCents" INTEGER NOT NULL,
    "targetCredits" INTEGER NOT NULL,
    "owedCredits" INTEGER NOT NULL,
    "recoverableCredits" INTEGER NOT NULL,
    "exceptionCredits" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "note" TEXT,
    "appliedCredits" INTEGER,
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefundReconciliation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentFee_objectId_key" ON "PaymentFee"("objectId");

-- CreateIndex
CREATE INDEX "PaymentFee_kind_syncedAt_idx" ON "PaymentFee"("kind", "syncedAt");

-- CreateIndex
CREATE INDEX "PaymentFee_checkoutSessionId_idx" ON "PaymentFee"("checkoutSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "RefundReconciliation_stripeEventId_key" ON "RefundReconciliation"("stripeEventId");

-- CreateIndex
CREATE INDEX "RefundReconciliation_status_createdAt_idx" ON "RefundReconciliation"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RefundReconciliation_chargeId_idx" ON "RefundReconciliation"("chargeId");

-- CreateIndex
CREATE INDEX "RefundReconciliation_userId_idx" ON "RefundReconciliation"("userId");
