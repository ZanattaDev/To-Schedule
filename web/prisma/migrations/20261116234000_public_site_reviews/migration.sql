-- AlterTable
ALTER TABLE "Service" ADD COLUMN "category" TEXT;

-- CreateTable
CREATE TABLE "CompanyPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyPhoto_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "author" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Review_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Review_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Company: colunas novas (ALTER simples, sem recriar a tabela)
ALTER TABLE "Company" ADD COLUMN "about" TEXT;
ALTER TABLE "Company" ADD COLUMN "amenities" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Company" ADD COLUMN "paymentMethods" TEXT NOT NULL DEFAULT 'PIX,CASH,DEBIT,CREDIT';
ALTER TABLE "Company" ADD COLUMN "instagram" TEXT;
ALTER TABLE "Company" ADD COLUMN "facebook" TEXT;
ALTER TABLE "Company" ADD COLUMN "tiktok" TEXT;

-- CreateIndex
CREATE INDEX "CompanyPhoto_companyId_position_idx" ON "CompanyPhoto"("companyId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Review_appointmentId_key" ON "Review"("appointmentId");

-- CreateIndex
CREATE INDEX "Review_companyId_createdAt_idx" ON "Review"("companyId", "createdAt");

