-- PayPal kernel (additive; DISABLED until configured). NOT applied to production here.
CREATE TABLE "PaypalEvent" ("eventId" TEXT NOT NULL PRIMARY KEY, "eventType" TEXT NOT NULL, "resourceId" TEXT, "status" TEXT NOT NULL DEFAULT 'received', "note" TEXT, "payload" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE INDEX "PaypalEvent_status_createdAt_idx" ON "PaypalEvent"("status","createdAt");
CREATE TABLE "PaypalCapture" ("captureId" TEXT NOT NULL PRIMARY KEY, "ledgerId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX "PaypalCapture_ledgerId_key" ON "PaypalCapture"("ledgerId");
CREATE TABLE "PaypalRefund" ("id" TEXT NOT NULL PRIMARY KEY, "ledgerId" TEXT NOT NULL, "userId" TEXT NOT NULL, "captureId" TEXT NOT NULL, "providerRefundId" TEXT, "amountMinor" INTEGER NOT NULL, "currency" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'requested', "origin" TEXT NOT NULL DEFAULT 'user-request', "idempotencyKey" TEXT NOT NULL, "reason" TEXT, "decidedBy" TEXT, "note" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "PaypalRefund_providerRefundId_key" ON "PaypalRefund"("providerRefundId");
CREATE UNIQUE INDEX "PaypalRefund_idempotencyKey_key" ON "PaypalRefund"("idempotencyKey");
CREATE INDEX "PaypalRefund_ledgerId_idx" ON "PaypalRefund"("ledgerId");
CREATE INDEX "PaypalRefund_userId_createdAt_idx" ON "PaypalRefund"("userId","createdAt");
CREATE INDEX "PaypalRefund_status_idx" ON "PaypalRefund"("status");
CREATE TABLE "PaypalSubscription" ("id" TEXT NOT NULL PRIMARY KEY, "providerSubId" TEXT NOT NULL, "userId" TEXT NOT NULL, "planKey" TEXT NOT NULL, "planVersion" INTEGER NOT NULL, "priceMinor" INTEGER NOT NULL, "currency" TEXT NOT NULL, "creditsPerPeriod" INTEGER NOT NULL, "status" TEXT NOT NULL DEFAULT 'approval_pending', "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false, "currentPeriodEnd" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "PaypalSubscription_providerSubId_key" ON "PaypalSubscription"("providerSubId");
CREATE INDEX "PaypalSubscription_userId_status_idx" ON "PaypalSubscription"("userId","status");
CREATE TABLE "PaypalPeriodGrant" ("providerTxnId" TEXT NOT NULL PRIMARY KEY, "subscriptionId" TEXT NOT NULL, "credits" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "PaypalPeriodGrant_subscriptionId_idx" ON "PaypalPeriodGrant"("subscriptionId");
