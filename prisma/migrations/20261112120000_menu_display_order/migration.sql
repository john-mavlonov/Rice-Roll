ALTER TABLE "Product" ADD COLUMN "rating" DECIMAL NOT NULL DEFAULT 0.00;

CREATE TABLE "MenuDisplaySettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "categoryOrder" TEXT NOT NULL DEFAULT '[]',
    "categorySorts" TEXT NOT NULL DEFAULT '{}',
    "globalSort" TEXT NOT NULL DEFAULT 'newest',
    "updatedAt" DATETIME NOT NULL
);
