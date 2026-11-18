ALTER TABLE "StoreSettings" ADD COLUMN "homeCategoryGridTemplateRows" TEXT NOT NULL DEFAULT 'repeat(1, minmax(0, 1fr))';
ALTER TABLE "StoreSettings" ADD COLUMN "homeCategoryGridAutoColumns" TEXT NOT NULL DEFAULT 'min(80vw, 24rem)';

UPDATE "StoreSettings"
SET "homeCategoryGridTemplateRows" = CASE
  WHEN "homeCategoryRows" = 2 THEN 'repeat(2, minmax(0, 1fr))'
  WHEN "homeCategoryRows" = 3 THEN 'repeat(3, minmax(0, 1fr))'
  ELSE 'repeat(1, minmax(0, 1fr))'
END;

UPDATE "StoreSettings"
SET "homeCategoryGridAutoColumns" = CASE
  WHEN "homeCategoryShape" = 'square' THEN 'min(72vw, 18rem)'
  ELSE 'min(80vw, 24rem)'
END;
