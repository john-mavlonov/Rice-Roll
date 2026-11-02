ALTER TABLE "StoreSettings" ADD COLUMN "contactWidgetEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StoreSettings" ADD COLUMN "contactWidgetUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StoreSettings" ADD COLUMN "contactWidgetIcon" TEXT NOT NULL DEFAULT 'message-circle';
