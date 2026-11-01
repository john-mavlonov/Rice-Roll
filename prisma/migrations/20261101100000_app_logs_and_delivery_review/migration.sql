ALTER TABLE "Order" ADD COLUMN "addressVerificationStatus" TEXT NOT NULL DEFAULT 'NOT_REQUIRED';

CREATE TABLE "AppLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "level" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "route" TEXT,
  "statusCode" INTEGER,
  "durationMs" INTEGER,
  "details" TEXT
);

CREATE INDEX "AppLog_createdAt_idx" ON "AppLog"("createdAt");
CREATE INDEX "AppLog_level_createdAt_idx" ON "AppLog"("level", "createdAt");
CREATE INDEX "AppLog_category_createdAt_idx" ON "AppLog"("category", "createdAt");
