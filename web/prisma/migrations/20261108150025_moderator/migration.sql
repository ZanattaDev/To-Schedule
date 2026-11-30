-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isModerator" BOOLEAN NOT NULL DEFAULT false,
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
INSERT INTO "new_User" ("createdAt", "disabledAt", "email", "failedLogins", "id", "isSuperAdmin", "lockedUntil", "name", "passwordChangedAt", "passwordHash", "phone", "recoveryCodes", "totpEnabled", "totpLastStep", "totpSecret", "vip") SELECT "createdAt", "disabledAt", "email", "failedLogins", "id", "isSuperAdmin", "lockedUntil", "name", "passwordChangedAt", "passwordHash", "phone", "recoveryCodes", "totpEnabled", "totpLastStep", "totpSecret", "vip" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
