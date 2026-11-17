-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DeliverySettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "restaurantAddress" TEXT NOT NULL DEFAULT '',
    "latitude" REAL,
    "longitude" REAL,
    "radiusKm" DECIMAL NOT NULL DEFAULT 5.00,
    "deliveryFee" DECIMAL NOT NULL DEFAULT 250.00,
    "extraKmFee" DECIMAL NOT NULL DEFAULT 50.00,
    "minimumOrder" DECIMAL NOT NULL DEFAULT 1000.00,
    "deliveryPerKmEnabled" BOOLEAN NOT NULL DEFAULT true,
    "freeDeliveryThresholdEnabled" BOOLEAN NOT NULL DEFAULT true,
    "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "pickupEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_DeliverySettings" ("deliveryEnabled", "deliveryFee", "extraKmFee", "id", "latitude", "longitude", "minimumOrder", "pickupEnabled", "radiusKm", "restaurantAddress", "updatedAt") SELECT "deliveryEnabled", "deliveryFee", "extraKmFee", "id", "latitude", "longitude", "minimumOrder", "pickupEnabled", "radiusKm", "restaurantAddress", "updatedAt" FROM "DeliverySettings";
DROP TABLE "DeliverySettings";
ALTER TABLE "new_DeliverySettings" RENAME TO "DeliverySettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
