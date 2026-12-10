ALTER TABLE "StoreSettings" ADD COLUMN "activeOrderSoundId" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "orderSoundDurationSeconds" INTEGER NOT NULL DEFAULT 10;
ALTER TABLE "StoreSettings" ADD COLUMN "orderSoundVolume" INTEGER NOT NULL DEFAULT 80;

CREATE TABLE "OrderNotificationSound" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "OrderNotificationSound_url_key" ON "OrderNotificationSound"("url");
CREATE INDEX "OrderNotificationSound_createdAt_idx" ON "OrderNotificationSound"("createdAt");
