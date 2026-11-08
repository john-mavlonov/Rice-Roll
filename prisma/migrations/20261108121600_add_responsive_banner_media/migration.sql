-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Banner" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "buttonText" TEXT NOT NULL DEFAULT 'Смотреть меню',
    "href" TEXT NOT NULL DEFAULT '/catalog',
    "imageUrl" TEXT NOT NULL,
    "tabletImageUrl" TEXT,
    "mobileImageUrl" TEXT,
    "overlayColor" TEXT NOT NULL DEFAULT '#000000',
    "overlayOpacity" INTEGER NOT NULL DEFAULT 0,
    "imageAlt" TEXT NOT NULL DEFAULT 'Блюда NAMI',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Banner" ("buttonText", "createdAt", "description", "href", "id", "imageAlt", "imageUrl", "isActive", "sortOrder", "title", "updatedAt") SELECT "buttonText", "createdAt", "description", "href", "id", "imageAlt", "imageUrl", "isActive", "sortOrder", "title", "updatedAt" FROM "Banner";
DROP TABLE "Banner";
ALTER TABLE "new_Banner" RENAME TO "Banner";
CREATE INDEX "Banner_isActive_sortOrder_idx" ON "Banner"("isActive", "sortOrder");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
