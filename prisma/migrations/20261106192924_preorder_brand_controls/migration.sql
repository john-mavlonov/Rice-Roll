-- AlterTable
ALTER TABLE "Order" ADD COLUMN "scheduledFor" DATETIME;

-- CreateTable
CREATE TABLE "BrandPalette" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "primaryColor" TEXT NOT NULL,
    "secondaryColor" TEXT NOT NULL,
    "accentColor" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PaymentSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "bankName" TEXT NOT NULL DEFAULT '',
    "recipientName" TEXT NOT NULL DEFAULT '',
    "transferDetails" TEXT NOT NULL DEFAULT '',
    "instructions" TEXT NOT NULL DEFAULT 'Оплата переводом после подтверждения заказа.',
    "showInstructions" BOOLEAN NOT NULL DEFAULT true,
    "qrCodeImage" TEXT,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PaymentSettings" ("bankName", "id", "instructions", "qrCodeImage", "recipientName", "transferDetails", "updatedAt") SELECT "bankName", "id", "instructions", "qrCodeImage", "recipientName", "transferDetails", "updatedAt" FROM "PaymentSettings";
DROP TABLE "PaymentSettings";
ALTER TABLE "new_PaymentSettings" RENAME TO "PaymentSettings";
CREATE TABLE "new_StoreSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "name" TEXT NOT NULL DEFAULT 'NAMI',
    "brandSubtitle" TEXT NOT NULL DEFAULT 'SUSHI ATELIER',
    "tagline" TEXT NOT NULL DEFAULT 'Роллы, которые собираем с уважением к продукту',
    "aboutTitle" TEXT NOT NULL DEFAULT 'Маленький повод сделать вечер лучше.',
    "aboutText" TEXT NOT NULL DEFAULT 'Собираем каждый заказ после подтверждения — внимательно к продукту, вкусу и деталям.',
    "phone" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "instagramUrl" TEXT,
    "vkUrl" TEXT,
    "telegramUrl" TEXT,
    "whatsappUrl" TEXT,
    "youtubeUrl" TEXT,
    "email" TEXT NOT NULL DEFAULT '',
    "footerNote" TEXT NOT NULL DEFAULT '',
    "logoUrl" TEXT,
    "primaryColor" TEXT NOT NULL DEFAULT '#183B32',
    "secondaryColor" TEXT NOT NULL DEFAULT '#F3EEE5',
    "accentColor" TEXT NOT NULL DEFAULT '#D87958',
    "acceptingOrders" BOOLEAN NOT NULL DEFAULT true,
    "timeZone" TEXT NOT NULL DEFAULT 'Europe/Moscow',
    "statusBannerMode" TEXT NOT NULL DEFAULT 'ALWAYS',
    "statusBannerText" TEXT NOT NULL DEFAULT '',
    "footerVisibility" TEXT NOT NULL DEFAULT '{}',
    "contactWidgetEnabled" BOOLEAN NOT NULL DEFAULT false,
    "contactWidgetUrl" TEXT NOT NULL DEFAULT '',
    "contactWidgetIcon" TEXT NOT NULL DEFAULT 'message-circle',
    "contactWidgetLabel" TEXT NOT NULL DEFAULT '',
    "preordersEnabled" BOOLEAN NOT NULL DEFAULT false,
    "adminPath" TEXT NOT NULL DEFAULT '/admin',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_StoreSettings" ("aboutText", "aboutTitle", "accentColor", "acceptingOrders", "address", "adminPath", "brandSubtitle", "contactWidgetEnabled", "contactWidgetIcon", "contactWidgetUrl", "createdAt", "email", "footerNote", "footerVisibility", "id", "instagramUrl", "logoUrl", "name", "phone", "primaryColor", "secondaryColor", "statusBannerMode", "statusBannerText", "tagline", "telegramUrl", "timeZone", "updatedAt", "vkUrl", "whatsappUrl", "youtubeUrl") SELECT "aboutText", "aboutTitle", "accentColor", "acceptingOrders", "address", "adminPath", "brandSubtitle", "contactWidgetEnabled", "contactWidgetIcon", "contactWidgetUrl", "createdAt", "email", "footerNote", "footerVisibility", "id", "instagramUrl", "logoUrl", "name", "phone", "primaryColor", "secondaryColor", "statusBannerMode", "statusBannerText", "tagline", "telegramUrl", "timeZone", "updatedAt", "vkUrl", "whatsappUrl", "youtubeUrl" FROM "StoreSettings";
DROP TABLE "StoreSettings";
ALTER TABLE "new_StoreSettings" RENAME TO "StoreSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "BrandPalette_createdAt_idx" ON "BrandPalette"("createdAt");
