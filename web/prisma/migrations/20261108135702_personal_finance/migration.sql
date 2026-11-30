-- CreateTable
CREATE TABLE "PersonalTransaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "paid" BOOLEAN NOT NULL DEFAULT true,
    "groupId" TEXT,
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PersonalTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PersonalBudget" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "limitCents" INTEGER NOT NULL,
    CONSTRAINT "PersonalBudget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PersonalGoal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "emoji" TEXT NOT NULL DEFAULT '🎯',
    "color" TEXT NOT NULL DEFAULT '#18a058',
    "targetCents" INTEGER NOT NULL,
    "savedCents" INTEGER NOT NULL DEFAULT 0,
    "deadline" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PersonalGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Company" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "segment" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "document" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "zipCode" TEXT,
    "address" TEXT,
    "addressNumber" TEXT,
    "district" TEXT,
    "city" TEXT,
    "state" TEXT,
    "primaryColor" TEXT NOT NULL,
    "logo" TEXT,
    "inviteCode" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "plan" TEXT NOT NULL DEFAULT 'FREE',
    "planSince" DATETIME,
    "feeDebitBp" INTEGER NOT NULL DEFAULT 199,
    "feeCreditBp" INTEGER NOT NULL DEFAULT 349,
    "feePixBp" INTEGER NOT NULL DEFAULT 0,
    "commissionOnNet" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Company" ("address", "addressNumber", "city", "commissionOnNet", "createdAt", "displayName", "district", "document", "documentType", "email", "feeCreditBp", "feeDebitBp", "feePixBp", "id", "inviteCode", "legalName", "logo", "phone", "primaryColor", "segment", "state", "timezone", "zipCode") SELECT "address", "addressNumber", "city", "commissionOnNet", "createdAt", "displayName", "district", "document", "documentType", "email", "feeCreditBp", "feeDebitBp", "feePixBp", "id", "inviteCode", "legalName", "logo", "phone", "primaryColor", "segment", "state", "timezone", "zipCode" FROM "Company";
DROP TABLE "Company";
ALTER TABLE "new_Company" RENAME TO "Company";
CREATE UNIQUE INDEX "Company_document_key" ON "Company"("document");
CREATE UNIQUE INDEX "Company_inviteCode_key" ON "Company"("inviteCode");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "PersonalTransaction_userId_date_idx" ON "PersonalTransaction"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalTransaction_userId_source_key" ON "PersonalTransaction"("userId", "source");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalBudget_userId_category_key" ON "PersonalBudget"("userId", "category");

-- CreateIndex
CREATE INDEX "PersonalGoal_userId_idx" ON "PersonalGoal"("userId");
