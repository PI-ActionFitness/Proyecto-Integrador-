-- HU-01 (reescrita por ADR-004): Company y companyId nullable con FK en las tablas que el frontend no conoce.
-- Location NO aparece: 1_locations_and_ai_cache (frontend) ya le puso companyId NOT NULL DEFAULT 'default'
-- y su índice. La FK de Location se pospone hasta el backfill de Action Fitness (ADR-004 R-4).
-- Location sigue el formato del frontend por ADR-004: no cambiar sin coordinar con el equipo frontend.

-- CreateEnum
CREATE TYPE "TaxRegime" AS ENUM ('RESPONSABLE_IVA', 'NO_RESPONSABLE_IVA', 'REGIMEN_SIMPLE', 'REGIMEN_ESPECIAL');

-- AlterTable (nullable: la app Next no escribe companyId en estas tablas, D-07)
ALTER TABLE "User" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "Employee" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "WorkLog" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "PayrollPeriod" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "AuditLog" ADD COLUMN     "companyId" TEXT;
ALTER TABLE "AiAuditCache" ADD COLUMN     "companyId" TEXT;

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nit" TEXT NOT NULL,
    "verificationDigit" INTEGER NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "phone" TEXT,
    "taxRegime" "TaxRegime",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Company_nit_key" ON "Company"("nit");
CREATE INDEX "User_companyId_idx" ON "User"("companyId");
CREATE INDEX "Employee_companyId_idx" ON "Employee"("companyId");
CREATE INDEX "WorkLog_companyId_idx" ON "WorkLog"("companyId");
CREATE INDEX "PayrollPeriod_companyId_idx" ON "PayrollPeriod"("companyId");
CREATE INDEX "AuditLog_companyId_idx" ON "AuditLog"("companyId");
CREATE INDEX "AiAuditCache_companyId_idx" ON "AiAuditCache"("companyId");

-- AddForeignKey (las filas actuales tienen NULL, que nunca viola una FK)
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkLog" ADD CONSTRAINT "WorkLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AiAuditCache" ADD CONSTRAINT "AiAuditCache_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
