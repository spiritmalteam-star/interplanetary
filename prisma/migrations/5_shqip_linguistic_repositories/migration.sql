-- additive only: Shqip linguistic repositories (ZAI-27, directive §21) — five permanent
-- repositories (LEXICON | GRAMMAR | SCIENTIFIC | PHILOSOPHY | MIRROR_EXPRESSION) in one
-- founder-curated table + the evaluation garden. Nothing destructive; no existing table touched.

-- CreateTable
CREATE TABLE "ShqipEntry" (
    "id" TEXT NOT NULL,
    "repository" TEXT NOT NULL,
    "term" TEXT,
    "content" TEXT NOT NULL,
    "guidance" TEXT,
    "exampleSq" TEXT,
    "exampleEn" TEXT,
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "enteredBy" TEXT NOT NULL,
    "keywords" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShqipEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShqipEvalCase" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "focus" TEXT NOT NULL,
    "rubric" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'mirror',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShqipEvalCase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShqipEntry_repository_status_idx" ON "ShqipEntry"("repository", "status");

-- CreateIndex
CREATE INDEX "ShqipEntry_status_updatedAt_idx" ON "ShqipEntry"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "ShqipEvalCase_active_createdAt_idx" ON "ShqipEvalCase"("active", "createdAt");
