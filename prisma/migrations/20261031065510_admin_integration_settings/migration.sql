-- CreateTable
CREATE TABLE "IntegrationSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "telegramBotTokenEncrypted" TEXT,
    "telegramChatId" TEXT,
    "yandexGeocoderKeyEncrypted" TEXT,
    "updatedAt" DATETIME NOT NULL
);
