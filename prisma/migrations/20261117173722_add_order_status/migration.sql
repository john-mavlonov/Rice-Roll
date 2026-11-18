-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderNumber" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "fulfillment" TEXT NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "address" TEXT,
    "distanceKm" DECIMAL,
    "outOfZone" BOOLEAN NOT NULL DEFAULT false,
    "addressVerificationStatus" TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
    "subtotal" DECIMAL NOT NULL,
    "discountAmount" DECIMAL NOT NULL DEFAULT 0.00,
    "deliveryFee" DECIMAL NOT NULL DEFAULT 0.00,
    "total" DECIMAL NOT NULL,
    "comment" TEXT,
    "scheduledFor" DATETIME,
    "orderStatus" TEXT NOT NULL DEFAULT 'ACCEPTED',
    "telegramSentAt" DATETIME,
    "telegramError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Order" ("address", "addressVerificationStatus", "comment", "createdAt", "customerName", "deliveryFee", "discountAmount", "distanceKm", "fulfillment", "id", "idempotencyKey", "orderNumber", "outOfZone", "paymentMethod", "phone", "scheduledFor", "subtotal", "telegramError", "telegramSentAt", "total", "updatedAt") SELECT "address", "addressVerificationStatus", "comment", "createdAt", "customerName", "deliveryFee", "discountAmount", "distanceKm", "fulfillment", "id", "idempotencyKey", "orderNumber", "outOfZone", "paymentMethod", "phone", "scheduledFor", "subtotal", "telegramError", "telegramSentAt", "total", "updatedAt" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");
CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");
CREATE INDEX "Order_phone_createdAt_idx" ON "Order"("phone", "createdAt");
CREATE INDEX "Order_fulfillment_createdAt_idx" ON "Order"("fulfillment", "createdAt");
CREATE INDEX "Order_orderStatus_createdAt_idx" ON "Order"("orderStatus", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
