-- Additive migration. Legacy URL and encrypted secret remain untouched.
ALTER TABLE "IntegrationSettings" ADD COLUMN "telegramWorkersJson" TEXT;
