-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_IntegrationSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "telegramBotTokenEncrypted" TEXT,
    "telegramChatId" TEXT,
    "telegramOrderTemplate" TEXT NOT NULL DEFAULT '',
    "yandexGeocoderKeyEncrypted" TEXT,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_IntegrationSettings" ("id", "telegramBotTokenEncrypted", "telegramChatId", "updatedAt", "yandexGeocoderKeyEncrypted") SELECT "id", "telegramBotTokenEncrypted", "telegramChatId", "updatedAt", "yandexGeocoderKeyEncrypted" FROM "IntegrationSettings";
DROP TABLE "IntegrationSettings";
ALTER TABLE "new_IntegrationSettings" RENAME TO "IntegrationSettings";
CREATE TABLE "new_StoreSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "name" TEXT NOT NULL DEFAULT 'NAMI',
    "tagline" TEXT NOT NULL DEFAULT 'Роллы, которые собираем с уважением к продукту',
    "aboutTitle" TEXT NOT NULL DEFAULT 'Маленький повод сделать вечер лучше.',
    "aboutText" TEXT NOT NULL DEFAULT 'Собираем каждый заказ после подтверждения — внимательно к продукту, вкусу и деталям.',
    "phone" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "instagramUrl" TEXT,
    "vkUrl" TEXT,
    "logoUrl" TEXT,
    "primaryColor" TEXT NOT NULL DEFAULT '#183B32',
    "secondaryColor" TEXT NOT NULL DEFAULT '#F3EEE5',
    "accentColor" TEXT NOT NULL DEFAULT '#D87958',
    "acceptingOrders" BOOLEAN NOT NULL DEFAULT true,
    "timeZone" TEXT NOT NULL DEFAULT 'Europe/Moscow',
    "statusBannerMode" TEXT NOT NULL DEFAULT 'ALWAYS',
    "statusBannerText" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_StoreSettings" ("aboutText", "aboutTitle", "accentColor", "acceptingOrders", "address", "createdAt", "id", "instagramUrl", "logoUrl", "name", "phone", "primaryColor", "secondaryColor", "tagline", "timeZone", "updatedAt", "vkUrl") SELECT "aboutText", "aboutTitle", "accentColor", "acceptingOrders", "address", "createdAt", "id", "instagramUrl", "logoUrl", "name", "phone", "primaryColor", "secondaryColor", "tagline", "timeZone", "updatedAt", "vkUrl" FROM "StoreSettings";
DROP TABLE "StoreSettings";
ALTER TABLE "new_StoreSettings" RENAME TO "StoreSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
