-- AlterTable
ALTER TABLE "Banner" ADD COLUMN "ctaSettings" TEXT NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "StoreSettings" ADD COLUMN "mobileMenuLinks" TEXT NOT NULL DEFAULT '[]';
