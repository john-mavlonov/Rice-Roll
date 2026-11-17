-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_IntegrationSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "telegramBotTokenEncrypted" TEXT,
    "telegramChatId" TEXT,
    "telegramOrderTemplate" TEXT NOT NULL DEFAULT '',
    "telegramOrderNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "yandexGeocoderKeyEncrypted" TEXT,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_IntegrationSettings" ("id", "telegramBotTokenEncrypted", "telegramChatId", "telegramOrderTemplate", "updatedAt", "yandexGeocoderKeyEncrypted") SELECT "id", "telegramBotTokenEncrypted", "telegramChatId", "telegramOrderTemplate", "updatedAt", "yandexGeocoderKeyEncrypted" FROM "IntegrationSettings";
DROP TABLE "IntegrationSettings";
ALTER TABLE "new_IntegrationSettings" RENAME TO "IntegrationSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
