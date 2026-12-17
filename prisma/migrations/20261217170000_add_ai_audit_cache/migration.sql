-- Persist AI audit and payslip explanations with a 30-day expiration policy.
CREATE TABLE "AiAuditCache" (
    "id" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AiAuditCache_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiAuditCache_cacheKey_key" ON "AiAuditCache"("cacheKey");
CREATE INDEX "AiAuditCache_kind_idx" ON "AiAuditCache"("kind");
CREATE INDEX "AiAuditCache_expiresAt_idx" ON "AiAuditCache"("expiresAt");
