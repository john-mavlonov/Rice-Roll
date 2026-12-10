-- CreateTable
CREATE TABLE "MaxRecipient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "botId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "selected" BOOLEAN NOT NULL DEFAULT false,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "lastEvent" BIGINT NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "NotificationDelivery" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "botId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttempt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "messageId" TEXT,
    "error" TEXT,
    CONSTRAINT "NotificationDelivery_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);


UPDATE "MenuDisplaySettings" SET "globalSort"='newest' WHERE "globalSort"='rating';
UPDATE "MenuDisplaySettings" SET "categorySorts"=(
  SELECT json_group_object(key, CASE WHEN value='rating' THEN 'newest' ELSE value END)
  FROM json_each("MenuDisplaySettings"."categorySorts")
) WHERE json_valid("categorySorts") AND EXISTS (
  SELECT 1 FROM json_each(CASE WHEN json_valid("categorySorts") THEN "categorySorts" ELSE '{}' END) WHERE value='rating'
);
ALTER TABLE "Product" DROP COLUMN "rating";
ALTER TABLE "Product" ADD COLUMN "excludeFromPickupDiscount" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "IntegrationSettings" ADD COLUMN "maxTokenEncrypted" TEXT;
ALTER TABLE "IntegrationSettings" ADD COLUMN "maxBotId" TEXT;
ALTER TABLE "IntegrationSettings" ADD COLUMN "maxEnabled" BOOLEAN NOT NULL DEFAULT false;
-- CreateIndex
CREATE UNIQUE INDEX "MaxRecipient_botId_chatId_key" ON "MaxRecipient"("botId", "chatId");

-- CreateIndex
CREATE INDEX "NotificationDelivery_status_nextAttempt_idx" ON "NotificationDelivery"("status", "nextAttempt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationDelivery_orderId_channel_target_key" ON "NotificationDelivery"("orderId", "channel", "target");

