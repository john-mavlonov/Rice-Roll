-- AlterTable
ALTER TABLE "IntegrationSettings" ADD COLUMN "yandexGoOAuthTokenEncrypted" TEXT;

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
    "calculationMode" TEXT NOT NULL DEFAULT 'DISTANCE',
    "yandexGoPricingMode" TEXT NOT NULL DEFAULT 'PASS_THROUGH',
    "yandexGoSubsidyPercent" INTEGER NOT NULL DEFAULT 5,
    "yandexGoSubsidyMinimumOrder" DECIMAL NOT NULL DEFAULT 0.00,
    "yandexGoTaxiClass" TEXT NOT NULL DEFAULT 'courier',
    "yandexGoCargoType" TEXT NOT NULL DEFAULT 'van',
    "yandexGoCargoLoaders" INTEGER NOT NULL DEFAULT 0,
    "yandexGoProCourier" BOOLEAN NOT NULL DEFAULT false,
    "yandexGoThermobag" BOOLEAN NOT NULL DEFAULT false,
    "yandexGoAutoCourier" BOOLEAN NOT NULL DEFAULT false,
    "yandexGoSkipDoorToDoor" BOOLEAN NOT NULL DEFAULT false,
    "yandexGoPackageLength" DECIMAL NOT NULL DEFAULT 0.30,
    "yandexGoPackageWidth" DECIMAL NOT NULL DEFAULT 0.20,
    "yandexGoPackageHeight" DECIMAL NOT NULL DEFAULT 0.10,
    "yandexGoPackageWeight" DECIMAL NOT NULL DEFAULT 1.00,
    "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "pickupEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_DeliverySettings" ("deliveryEnabled", "deliveryFee", "deliveryPerKmEnabled", "extraKmFee", "freeDeliveryThresholdEnabled", "id", "latitude", "longitude", "minimumOrder", "pickupEnabled", "radiusKm", "restaurantAddress", "updatedAt") SELECT "deliveryEnabled", "deliveryFee", "deliveryPerKmEnabled", "extraKmFee", "freeDeliveryThresholdEnabled", "id", "latitude", "longitude", "minimumOrder", "pickupEnabled", "radiusKm", "restaurantAddress", "updatedAt" FROM "DeliverySettings";
DROP TABLE "DeliverySettings";
ALTER TABLE "new_DeliverySettings" RENAME TO "DeliverySettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
