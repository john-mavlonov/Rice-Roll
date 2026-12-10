-- AlterTable
ALTER TABLE "Admin" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE INDEX "Order_acceptedAt_createdAt_idx" ON "Order"("acceptedAt", "createdAt");
