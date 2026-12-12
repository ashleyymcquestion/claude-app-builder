-- CreateEnum
CREATE TYPE "PurchaseKind" AS ENUM ('EXTRA_TIME', 'UNLIMITED_MONTH');

-- Waitlists are gone: everyone who wants to go is going.
UPDATE "Rsvp" SET "status" = 'CANCELLED' WHERE "status" = 'WAITLIST';

-- AlterEnum
BEGIN;
CREATE TYPE "RsvpStatus_new" AS ENUM ('GOING', 'CANCELLED');
ALTER TABLE "Rsvp" ALTER COLUMN "status" TYPE "RsvpStatus_new" USING ("status"::text::"RsvpStatus_new");
ALTER TYPE "RsvpStatus" RENAME TO "RsvpStatus_old";
ALTER TYPE "RsvpStatus_new" RENAME TO "RsvpStatus";
DROP TYPE "public"."RsvpStatus_old";
COMMIT;

-- AlterTable
ALTER TABLE "Event" DROP COLUMN "capacity";

-- AlterTable
ALTER TABLE "Rsvp" ADD COLUMN "checkedInAt" TIMESTAMP(3);
-- Keep host check-ins from before self check-in existed.
UPDATE "Rsvp" r SET "checkedInAt" = e."startsAt" FROM "Event" e WHERE r."eventId" = e."id" AND r."attended" = true;
ALTER TABLE "Rsvp" DROP COLUMN "attended";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "attended",
DROP COLUMN "noShows",
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT,
ADD COLUMN     "unlimitedUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "PurchaseKind" NOT NULL,
    "eventId" TEXT,
    "amountCents" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "providerRef" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_providerRef_key" ON "Purchase"("providerRef");

-- CreateIndex
CREATE INDEX "Purchase_userId_eventId_idx" ON "Purchase"("userId", "eventId");

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CreateIndex
CREATE UNIQUE INDEX "User_stripeCustomerId_key" ON "User"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "User_stripeSubscriptionId_key" ON "User"("stripeSubscriptionId");
