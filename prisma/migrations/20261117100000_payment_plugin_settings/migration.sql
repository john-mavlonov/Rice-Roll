ALTER TABLE "PaymentSettings" ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PaymentSettings" ADD COLUMN "deliveryCashEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PaymentSettings" ADD COLUMN "deliveryTransferEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PaymentSettings" ADD COLUMN "pickupCashEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PaymentSettings" ADD COLUMN "pickupTransferEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PaymentSettings" ADD COLUMN "transferPhone" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentSettings" ADD COLUMN "transferCardNumber" TEXT NOT NULL DEFAULT '';
