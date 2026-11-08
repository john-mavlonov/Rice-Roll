-- AlterTable
ALTER TABLE "StoreSettings" ADD COLUMN "darkPrimaryColor" TEXT NOT NULL DEFAULT '#7DC4A6';
ALTER TABLE "StoreSettings" ADD COLUMN "darkSecondaryColor" TEXT NOT NULL DEFAULT '#2C3D37';
ALTER TABLE "StoreSettings" ADD COLUMN "darkAccentColor" TEXT NOT NULL DEFAULT '#E8906F';
ALTER TABLE "StoreSettings" ADD COLUMN "lightBackgroundMode" TEXT NOT NULL DEFAULT 'DEFAULT';
ALTER TABLE "StoreSettings" ADD COLUMN "lightBackgroundColor" TEXT NOT NULL DEFAULT '#F5F1E9';
ALTER TABLE "StoreSettings" ADD COLUMN "lightBackgroundColor2" TEXT NOT NULL DEFAULT '#E8DFD0';
ALTER TABLE "StoreSettings" ADD COLUMN "lightBackgroundAngle" INTEGER NOT NULL DEFAULT 160;
ALTER TABLE "StoreSettings" ADD COLUMN "darkBackgroundMode" TEXT NOT NULL DEFAULT 'DEFAULT';
ALTER TABLE "StoreSettings" ADD COLUMN "darkBackgroundColor" TEXT NOT NULL DEFAULT '#182C27';
ALTER TABLE "StoreSettings" ADD COLUMN "darkBackgroundColor2" TEXT NOT NULL DEFAULT '#0F1F1B';
ALTER TABLE "StoreSettings" ADD COLUMN "darkBackgroundAngle" INTEGER NOT NULL DEFAULT 160;
ALTER TABLE "StoreSettings" ADD COLUMN "footerColorLight" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StoreSettings" ADD COLUMN "footerColorDark" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StoreSettings" ADD COLUMN "defaultTheme" TEXT NOT NULL DEFAULT 'light';
ALTER TABLE "StoreSettings" ADD COLUMN "themeToggleEnabled" BOOLEAN NOT NULL DEFAULT true;
