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
    "planUntil" DATETIME,
    "vip" BOOLEAN NOT NULL DEFAULT false,
    "suspendedAt" DATETIME,
    "suspendReason" TEXT,
    "feeDebitBp" INTEGER NOT NULL DEFAULT 199,
    "feeCreditBp" INTEGER NOT NULL DEFAULT 349,
    "feePixBp" INTEGER NOT NULL DEFAULT 0,
    "commissionOnNet" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Company" ("address", "addressNumber", "city", "commissionOnNet", "createdAt", "displayName", "district", "document", "documentType", "email", "feeCreditBp", "feeDebitBp", "feePixBp", "id", "inviteCode", "legalName", "logo", "phone", "plan", "planSince", "planUntil", "primaryColor", "segment", "state", "timezone", "zipCode") SELECT "address", "addressNumber", "city", "commissionOnNet", "createdAt", "displayName", "district", "document", "documentType", "email", "feeCreditBp", "feeDebitBp", "feePixBp", "id", "inviteCode", "legalName", "logo", "phone", "plan", "planSince", "planUntil", "primaryColor", "segment", "state", "timezone", "zipCode" FROM "Company";
DROP TABLE "Company";
ALTER TABLE "new_Company" RENAME TO "Company";
CREATE UNIQUE INDEX "Company_document_key" ON "Company"("document");
CREATE UNIQUE INDEX "Company_inviteCode_key" ON "Company"("inviteCode");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "vip" BOOLEAN NOT NULL DEFAULT false,
    "disabledAt" DATETIME,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "passwordChangedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "totpSecret" TEXT,
    "totpLastStep" INTEGER,
    "recoveryCodes" TEXT
);
INSERT INTO "new_User" ("createdAt", "email", "failedLogins", "id", "lockedUntil", "name", "passwordChangedAt", "passwordHash", "phone", "recoveryCodes", "totpEnabled", "totpLastStep", "totpSecret") SELECT "createdAt", "email", "failedLogins", "id", "lockedUntil", "name", "passwordChangedAt", "passwordHash", "phone", "recoveryCodes", "totpEnabled", "totpLastStep", "totpSecret" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
