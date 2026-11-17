ALTER TABLE "StoreSettings" ADD COLUMN "statusBannerEnabled" BOOLEAN NOT NULL DEFAULT true;

UPDATE "StoreSettings"
SET "statusBannerEnabled" = false,
    "statusBannerMode" = 'ALWAYS'
WHERE "statusBannerMode" = 'HIDDEN';
