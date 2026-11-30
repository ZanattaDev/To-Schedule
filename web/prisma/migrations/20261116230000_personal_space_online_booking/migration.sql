-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "publicTokenHash" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "source" TEXT;

-- AlterTable
ALTER TABLE "PersonalBudget" ADD COLUMN "spaceId" TEXT;

-- AlterTable
ALTER TABLE "PersonalGoal" ADD COLUMN "spaceId" TEXT;

-- AlterTable
ALTER TABLE "PersonalTransaction" ADD COLUMN "spaceId" TEXT;

-- CreateTable
CREATE TABLE "PersonalSpace" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL DEFAULT 'Minhas finanças',
    "ownerId" TEXT NOT NULL,
    "inviteCode" TEXT NOT NULL,
    "extraSeats" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PersonalSpaceMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "spaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PersonalSpaceMember_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "PersonalSpace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PersonalSpaceMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Company: colunas novas (ALTER simples, sem recriar a tabela)
ALTER TABLE "Company" ADD COLUMN "slug" TEXT;
ALTER TABLE "Company" ADD COLUMN "bookingEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Company" ADD COLUMN "bookingLeadMin" INTEGER NOT NULL DEFAULT 60;
ALTER TABLE "Company" ADD COLUMN "bookingDaysAhead" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "Company" ADD COLUMN "bookingCancelHours" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "Company" ADD COLUMN "bookingMessage" TEXT;
CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalSpace_inviteCode_key" ON "PersonalSpace"("inviteCode");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalSpaceMember_userId_key" ON "PersonalSpaceMember"("userId");

-- CreateIndex
CREATE INDEX "PersonalSpaceMember_spaceId_idx" ON "PersonalSpaceMember"("spaceId");

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_publicTokenHash_key" ON "Appointment"("publicTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalBudget_spaceId_category_key" ON "PersonalBudget"("spaceId", "category");

-- CreateIndex
CREATE INDEX "PersonalGoal_spaceId_idx" ON "PersonalGoal"("spaceId");

-- CreateIndex
CREATE INDEX "PersonalTransaction_spaceId_date_idx" ON "PersonalTransaction"("spaceId", "date");

