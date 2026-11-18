ALTER TABLE "DeliverySettings" ADD COLUMN "extraKmFee" DECIMAL NOT NULL DEFAULT 50.00;

ALTER TABLE "StoreSettings" ADD COLUMN "telegramUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "whatsappUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "youtubeUrl" TEXT;
ALTER TABLE "StoreSettings" ADD COLUMN "email" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StoreSettings" ADD COLUMN "footerNote" TEXT NOT NULL DEFAULT '';

CREATE TABLE "InfoPage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL DEFAULT '',
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "showInFooter" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "InfoPage_slug_key" ON "InfoPage"("slug");
CREATE INDEX "InfoPage_isPublished_showInFooter_sortOrder_idx" ON "InfoPage"("isPublished", "showInFooter", "sortOrder");

INSERT INTO "InfoPage" ("id", "slug", "title", "content", "isPublished", "showInFooter", "sortOrder", "updatedAt") VALUES
  (lower(hex(randomblob(16))), 'about', 'О компании',
   'Мы готовим роллы и сеты вручную, после подтверждения заказа, из свежих продуктов.' || char(10) || char(10) || '## Наш подход' || char(10) || 'Короткое меню, понятный состав и внимание к каждой детали — от риса до подачи.' || char(10) || char(10) || 'Расскажите здесь об истории вашей кухни, команде и ценностях. Текст можно изменить в админке в разделе «Страницы».',
   1, 1, 0, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'delivery', 'Доставка и оплата',
   '## Доставка' || char(10) || 'Если адрес находится в зоне доставки, доставка бесплатная. За пределами зоны стоимость рассчитывается по расстоянию — итоговая сумма показывается при оформлении заказа.' || char(10) || char(10) || '## Самовывоз' || char(10) || 'Заберите заказ в ресторане в удобное время — это всегда бесплатно.' || char(10) || char(10) || '## Оплата' || char(10) || 'Оплата переводом после подтверждения заказа. Реквизиты и QR-код отправляются на странице подтверждения.',
   1, 1, 1, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'contacts', 'Контакты',
   'Телефон, адрес и график работы указаны в нижней части сайта. Если у вас есть вопрос по заказу, позвоните или напишите нам в мессенджер.',
   1, 1, 2, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'privacy', 'Политика конфиденциальности',
   'Мы используем имя, телефон и адрес доставки только для выполнения заказа и связи с вами.' || char(10) || char(10) || '## Хранение данных' || char(10) || 'Данные хранятся на сервере магазина и не передаются третьим лицам, кроме случаев, необходимых для выполнения заказа.' || char(10) || char(10) || 'Проверьте и дополните текст в соответствии с требованиями вашей юрисдикции.',
   1, 1, 3, CURRENT_TIMESTAMP);
