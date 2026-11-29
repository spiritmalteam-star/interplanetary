-- additive only: privacy-preserving real-device performance sessions

-- CreateTable
CREATE TABLE "PerfSession" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "visibleAtEnd" BOOLEAN,
    "deviceClass" TEXT NOT NULL,
    "cores" INTEGER,
    "deviceMemoryGb" DOUBLE PRECISION,
    "viewportW" INTEGER,
    "route" TEXT,
    "durationMs" INTEGER,
    "lcpMs" INTEGER,
    "cls" DOUBLE PRECISION,
    "inpMs" INTEGER,
    "longTaskCount" INTEGER,
    "longTaskWorstMs" INTEGER,
    "lagMaxMs" INTEGER,
    "jsErrors" INTEGER,
    "memoryMb" INTEGER,
    "streamsStarted" INTEGER,
    "streamsInterrupted" INTEGER,
    "hiddenCount" INTEGER,
    "deployment" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PerfSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PerfSession_receivedAt_idx" ON "PerfSession"("receivedAt");

-- CreateIndex
CREATE INDEX "PerfSession_kind_visibleAtEnd_receivedAt_idx" ON "PerfSession"("kind", "visibleAtEnd", "receivedAt");

-- CreateIndex
CREATE INDEX "PerfSession_deviceClass_receivedAt_idx" ON "PerfSession"("deviceClass", "receivedAt");
