/*
  Warnings:

  - You are about to drop the column `searchVector` on the `Post` table. All the data in the column will be lost.
  - You are about to drop the column `searchVector` on the `Profile` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "Post_searchVector_idx";

-- DropIndex
DROP INDEX "Profile_searchVector_idx";

-- AlterTable
ALTER TABLE "Post" DROP COLUMN "searchVector";

-- AlterTable
ALTER TABLE "Profile" DROP COLUMN "searchVector";

-- AlterTable
ALTER TABLE "TwoFactor" ADD COLUMN     "failedVerificationCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "verified" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;
