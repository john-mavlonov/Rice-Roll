ALTER TABLE "IntegrationSettings" ADD COLUMN "telegramTransport" TEXT NOT NULL DEFAULT 'DIRECT';
ALTER TABLE "IntegrationSettings" ADD COLUMN "telegramWorkerUrl" TEXT;
ALTER TABLE "IntegrationSettings" ADD COLUMN "telegramWorkerSecretEncrypted" TEXT;
