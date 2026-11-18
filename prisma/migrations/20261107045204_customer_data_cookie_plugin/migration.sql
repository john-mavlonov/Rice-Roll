-- CreateTable
CREATE TABLE "CustomerDataCookiePlugin" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "saveName" BOOLEAN NOT NULL DEFAULT true,
    "savePhone" BOOLEAN NOT NULL DEFAULT true,
    "saveAddress" BOOLEAN NOT NULL DEFAULT true,
    "saveComment" BOOLEAN NOT NULL DEFAULT false,
    "cookieMaxAgeDays" INTEGER DEFAULT 30,
    "updatedAt" DATETIME NOT NULL
);
