// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { BrandPaletteControls } from "@/components/admin/brand-palette-controls"
// Поле загрузки изображения по ссылке или файлом
import { ImageUrlField } from "@/components/admin/image-fields"
// Карта с редактируемой зоной доставки
import { DeliveryZoneMap } from "@/components/admin/delivery-zone-map"
// Кнопка проверки Telegram
import { TelegramTestButton } from "@/components/admin/telegram-test-button"
// Редактор шаблона сообщения о заказе
import { TelegramTemplateEditor } from "@/components/admin/telegram-template-editor"
// Кнопка проверки Яндекс Карт
import { YandexTestButton } from "@/components/admin/yandex-test-button"
// Кнопка
import { Button } from "@/components/ui/button"
// Доступное поле формы и его подпись
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
// Поле ввода
import { Input } from "@/components/ui/input"
// Подпись к полю
import { Label } from "@/components/ui/label"
// Многострочное поле ввода
import { Textarea } from "@/components/ui/textarea"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"
// Настраиваемый адрес панели
import { getAdminPath } from "@/lib/admin-path"
// Чтение сохранённых ключей интеграций
import { getIntegrationConfig } from "@/lib/integrations"
// Список часовых поясов для выпадающего списка
import { getTimeZoneOptions } from "@/lib/time-zones"
import { PREORDER_LEAD_TIME_OPTIONS } from "@/lib/schedule"
// Допустимые варианты иконки кнопки внешнего чата
import { CONTACT_WIDGET_ICON_OPTIONS, sanitizeContactWidgetSvg } from "@/lib/contact-widget"
// Страницы, на которых можно скрыть футер, и разбор настройки
import { parseStoreFooterVisibility, STORE_FOOTER_PAGES } from "@/lib/storefront-pages"
// Серверные действия: сохранение каждого раздела настроек
import { updateAdminPathAction, updateDeliverySettingsAction, updateFooterVisibilityAction, updateIntegrationSettingsAction, updatePaymentSettingsAction, updateStoreSettingsAction, updateWorkingHoursAction } from "@/app/admin/actions"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Параметры адреса: сообщения после действий
type SearchParams = Promise<{ error?: string; saved?: string }>
// Названия дней недели; индекс совпадает с номером дня (0 — воскресенье)
const weekDays = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"]

// Превращает сохранённые интервалы работы в текст «11:00–15:00, 17:00–23:00»
function intervalText(value: unknown) {
  // Если данные не список — пустая строка
  if (!Array.isArray(value)) return ""
  return value.flatMap((entry) => {
    // Пропускаем некорректные элементы
    if (!entry || typeof entry !== "object") return []
    const interval = entry as Record<string, unknown>
    // Берём только интервалы с временем открытия и закрытия
    return typeof interval.open === "string" && typeof interval.close === "string" ? [`${interval.open}–${interval.close}`] : []
  }).join(", ")
}

// Страница настроек магазина
export default async function AdminSettingsPage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  // Параллельно загружаем настройки, часы работы и интеграции
  const [context, hours, integrations, adminPath, palettes] = await Promise.all([
    getStoreContext(),
    prisma.workingHours.findMany({ orderBy: { weekday: "asc" } }),
    getIntegrationConfig(),
    getAdminPath(),
    prisma.brandPalette.findMany({ orderBy: { updatedAt: "desc" }, take: 24, select: { id: true, name: true, primaryColor: true, secondaryColor: true, accentColor: true } }),
  ])
  // Часы работы по номеру дня недели для быстрого доступа
  const byWeekday = new Map(hours.map((day) => [day.weekday, day]))
  // Подключены ли геокодер Яндекса и Telegram
  const geocoderConfigured = Boolean(integrations.yandexGeocoderApiKey)
  const yandexGoConfigured = Boolean(integrations.yandexGoOAuthToken)
  const telegramConfigured = Boolean(integrations.telegramBotToken && integrations.telegramChatId)
  // Основные настройки
  const { settings, delivery, payment } = context
  // Варианты часовых поясов; если сохранённого нет в списке — берём Москву
  const timeZoneOptions = getTimeZoneOptions(settings.timeZone)
  const selectedTimeZone = timeZoneOptions.some((option) => option.value === settings.timeZone) ? settings.timeZone : "Europe/Moscow"
  // На каких страницах показывать футер
  const footerVisibility = parseStoreFooterVisibility(settings.footerVisibility)
  const customContactWidgetSvg = sanitizeContactWidgetSvg(settings.contactWidgetCustomSvg ?? "")

  return (
    <div>
      {/* Заголовок страницы */}
      <header className="mb-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">КОНТРОЛЬ МАГАЗИНА</p><h1 className="font-display mt-2 text-4xl tracking-tight">Настройки</h1><p className="mt-2 text-sm text-muted-foreground">Контакты, бренд, доставка, график и оплата.</p></header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />

      <section className="mb-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ДОСТУП</p><h2 className="font-display mt-2 text-2xl">Адрес панели управления</h2><p className="mt-2 text-xs leading-5 text-muted-foreground">Изменится путь после домена, например на /my-panel. Старый /admin будет перенаправлять на новый адрес; вход по паролю и проверка роли администратора останутся обязательными.</p></div>
        <form action={updateAdminPathAction} className="flex flex-col gap-5 sm:flex-row sm:items-end">
          <FieldGroup className="flex-1">
            <Field>
              <FieldLabel htmlFor="admin-path">Путь админки</FieldLabel>
              <Input id="admin-path" name="adminPath" required maxLength={41} defaultValue={adminPath} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="/my-panel" />
              <FieldDescription>Один сегмент из латинских букв, цифр и дефисов. Домен и протокол менять не нужно.</FieldDescription>
            </Field>
          </FieldGroup>
          <Button type="submit" className="rounded-full">Сохранить адрес</Button>
        </form>
      </section>

      {/* Раздел 1: магазин и оформление */}
      <section className="mb-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ВИТРИНА</p><h2 className="font-display mt-2 text-2xl">Магазин и оформление</h2></div>
        <form action={updateStoreSettingsAction} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Название и телефон */}
            <div><Label htmlFor="store-name">Название магазина</Label><Input id="store-name" name="name" required maxLength={100} defaultValue={settings.name} className="mt-2" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Название обновится на витрине, в метаданных и сохранённых текстах; новые номера заказов получат его префикс. Номера уже оформленных заказов останутся прежними, чтобы сохранить ссылки и историю.</p></div>
            <div><Label htmlFor="store-phone">Телефон</Label><Input id="store-phone" name="phone" type="tel" maxLength={32} defaultValue={settings.phone} className="mt-2" placeholder="+7 900 000-00-00" /></div>
            {/* Подпись под названием */}
            <div className="md:col-span-2"><Label htmlFor="store-brand-subtitle">Подпись под названием</Label><Input id="store-brand-subtitle" name="brandSubtitle" maxLength={80} defaultValue={settings.brandSubtitle} className="mt-2" placeholder="SUSHI ATELIER" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Показывается под названием в шапке, баннере и футере.</p></div>
            {/* Слоган и адрес */}
            <div className="md:col-span-2"><Label htmlFor="store-tagline">Короткий слоган</Label><Input id="store-tagline" name="tagline" maxLength={180} defaultValue={settings.tagline} className="mt-2" /></div>
            <div className="md:col-span-2"><Label htmlFor="store-address">Адрес для витрины</Label><Input id="store-address" name="address" maxLength={240} defaultValue={settings.address} className="mt-2" /></div>
            {/* Ссылки на соцсети */}
            <div><Label htmlFor="store-instagram">Instagram URL</Label><Input id="store-instagram" name="instagramUrl" type="url" defaultValue={settings.instagramUrl ?? ""} className="mt-2" placeholder="https://instagram.com/…" /></div>
            <div><Label htmlFor="store-vk">VK URL</Label><Input id="store-vk" name="vkUrl" type="url" defaultValue={settings.vkUrl ?? ""} className="mt-2" placeholder="https://vk.com/…" /></div>
            <div><Label htmlFor="store-telegram">Telegram URL</Label><Input id="store-telegram" name="telegramUrl" type="url" defaultValue={settings.telegramUrl ?? ""} className="mt-2" placeholder="https://t.me/…" /></div>
            <div><Label htmlFor="store-whatsapp">WhatsApp URL</Label><Input id="store-whatsapp" name="whatsappUrl" type="url" defaultValue={settings.whatsappUrl ?? ""} className="mt-2" placeholder="https://wa.me/…" /></div>
            <div><Label htmlFor="store-youtube">YouTube URL</Label><Input id="store-youtube" name="youtubeUrl" type="url" defaultValue={settings.youtubeUrl ?? ""} className="mt-2" placeholder="https://youtube.com/…" /></div>
            <fieldset className="md:col-span-2 grid gap-4 rounded-2xl border border-border/70 p-4 sm:grid-cols-2">
              <legend className="px-1 text-xs font-semibold">Плавающая кнопка внешнего чата</legend>
              <div className="sm:col-span-2">
                <label htmlFor="contact-widget-enabled" className="flex items-start gap-3 rounded-xl bg-secondary/40 p-4">
                  <input id="contact-widget-enabled" name="contactWidgetEnabled" type="checkbox" defaultChecked={settings.contactWidgetEnabled} className="mt-1 size-4 accent-[var(--store-primary)]" />
                  <span><strong className="text-sm">Показывать кнопку внизу справа</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Кнопка откроет указанный сайт в новой вкладке. Встроенного чата на сайте не будет.</span></span>
                </label>
              </div>
              <div><Label htmlFor="contact-widget-url">Ссылка на чат или контакт</Label><Input id="contact-widget-url" name="contactWidgetUrl" type="url" maxLength={2048} defaultValue={settings.contactWidgetUrl} className="mt-2" placeholder="https://t.me/…" /><p className="mt-2 text-xs text-muted-foreground">При включённой кнопке нужна ссылка с http:// или https://.</p></div>
              <div><Label htmlFor="contact-widget-icon">Иконка кнопки</Label><select id="contact-widget-icon" name="contactWidgetIcon" defaultValue={settings.contactWidgetIcon} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">{CONTACT_WIDGET_ICON_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><p className="mt-2 text-xs text-muted-foreground">В том числе фирменный значок Telegram.</p></div>
              <div className="sm:col-span-2">
                <Label htmlFor="contact-widget-svg-file">Своя SVG-иконка</Label>
                <Input id="contact-widget-svg-file" name="contactWidgetSvgFile" type="file" accept=".svg,image/svg+xml" className="mt-2" />
                <p className="mt-2 text-xs leading-5 text-muted-foreground">Загрузите файл .svg до 24 КБ. Он заменит выбранную выше иконку; ссылка на чат останется прежней.</p>
                {settings.contactWidgetCustomSvg && (
                  <div className="mt-3 flex items-center gap-3 rounded-xl border border-border/70 p-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      {customContactWidgetSvg ? <span aria-hidden="true" className="size-5 [&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: customContactWidgetSvg }} /> : <span className="text-xs">SVG</span>}
                    </span>
                    <span className="text-sm">Своя SVG-иконка сохранена</span>
                  </div>
                )}
                {settings.contactWidgetCustomSvg && (
                  <label htmlFor="contact-widget-clear-svg" className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <input id="contact-widget-clear-svg" name="clearContactWidgetCustomSvg" type="checkbox" className="size-4 accent-[var(--store-primary)]" />
                    Удалить свою иконку и использовать выбранную выше
                  </label>
                )}
              </div>
              <div className="sm:col-span-2"><Label htmlFor="contact-widget-label">Подпись кнопки</Label><Input id="contact-widget-label" name="contactWidgetLabel" maxLength={60} defaultValue={settings.contactWidgetLabel} className="mt-2" placeholder="Заказать через бота" /><p className="mt-2 text-xs leading-5 text-muted-foreground">На телефоне показывается компактная иконка; на широком экране — значок и эта подпись.</p></div>
            </fieldset>
            {/* Email для связи */}
            <div><Label htmlFor="store-email">Email для связи</Label><Input id="store-email" name="email" type="email" maxLength={254} defaultValue={settings.email} className="mt-2" placeholder="hello@example.com" /></div>
            {/* Заметка в футере */}
            <div className="md:col-span-2"><Label htmlFor="store-footer-note">Короткая заметка в футере</Label><Input id="store-footer-note" name="footerNote" maxLength={240} defaultValue={settings.footerNote} className="mt-2" placeholder="Например: Доставка ежедневно, готовим после заказа" /><p className="mt-2 text-xs text-muted-foreground">Пустые поля и ссылки в футере не отображаются. Страницы футера редактируются в разделе «Страницы».</p></div>
            {/* Блок «О нас»: заголовок и часовой пояс */}
            <div><Label htmlFor="store-about-title">Заголовок блока «О нас»</Label><Input id="store-about-title" name="aboutTitle" maxLength={180} defaultValue={settings.aboutTitle} className="mt-2" /></div>
            <div><Label htmlFor="store-timezone">Часовой пояс</Label><select id="store-timezone" name="timeZone" required defaultValue={selectedTimeZone} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">{timeZoneOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><p className="mt-2 text-xs leading-5 text-muted-foreground">Выберите город из списка IANA. Смещение UTC указано для текущей даты; расписание и время заказов будут отображаться в этой зоне.</p></div>
            {/* Текст блока «О нас» */}
            <div className="md:col-span-2"><Label htmlFor="store-about-text">Текст блока «О нас»</Label><Textarea id="store-about-text" name="aboutText" maxLength={2000} defaultValue={settings.aboutText} className="mt-2 min-h-24" /></div>
          </div>
          {/* Логотип */}
          <div><Label>Логотип</Label><div className="mt-2"><ImageUrlField name="logoUrl" initialUrl={settings.logoUrl ?? ""} label={`Логотип ${settings.name}`} /></div></div>
          {/* Цвета бренда и сохранённые комбинации */}
          <BrandPaletteControls initialColors={{ primaryColor: settings.primaryColor, secondaryColor: settings.secondaryColor, accentColor: settings.accentColor }} palettes={palettes} />
          {/* Раздельное управление обычными заказами и предзаказами */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-start gap-3 rounded-2xl border border-border/70 p-4 text-sm"><input type="checkbox" name="acceptingOrders" defaultChecked={settings.acceptingOrders} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Принимать обычные заказы</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Ручное включение или пауза оформления в рабочее время.</span></span></label>
            <label className="flex items-start gap-3 rounded-2xl border border-border/70 p-4 text-sm"><input type="checkbox" name="preordersEnabled" defaultChecked={settings.preordersEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Разрешить предзаказы</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Клиенты смогут выбрать свободное время в графике — в том числе когда ресторан закрыт.</span></span></label>
          </div>
          <div className="max-w-sm"><Label htmlFor="preorder-interval-minutes">Шаг времени предзаказа</Label><select id="preorder-interval-minutes" name="preorderIntervalMinutes" defaultValue={settings.preorderIntervalMinutes} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value={10}>Каждые 10 минут</option><option value={15}>Каждые 15 минут</option><option value={30}>Каждые 30 минут</option></select><p className="mt-2 text-xs leading-relaxed text-muted-foreground">С этим шагом покупатель сможет выбрать время в прокручиваемом колесе.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="delivery-preorder-lead">Минимум до доставки</Label><select id="delivery-preorder-lead" name="deliveryPreorderLeadMinutes" required defaultValue={settings.deliveryPreorderLeadMinutes} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">{PREORDER_LEAD_TIME_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes === 0 ? "Без дополнительного ожидания" : `${minutes} минут`}</option>)}</select><p className="mt-2 text-xs leading-5 text-muted-foreground">Ближайший слот будет с учётом приготовления и доставки.</p></div>
            <div><Label htmlFor="pickup-preorder-lead">Минимум до самовывоза</Label><select id="pickup-preorder-lead" name="pickupPreorderLeadMinutes" required defaultValue={settings.pickupPreorderLeadMinutes} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">{PREORDER_LEAD_TIME_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes === 0 ? "Без дополнительного ожидания" : `${minutes} минут`}</option>)}</select><p className="mt-2 text-xs leading-5 text-muted-foreground">Для самовывоза можно задать отдельный минимальный срок.</p></div>
          </div>
          {/* Настройка верхней плашки со статусом */}
          <fieldset className="grid gap-4 rounded-2xl border border-border/70 p-4 md:grid-cols-2"><legend className="px-1 text-xs font-semibold">Плашка режима работы</legend>
            <div><Label htmlFor="status-banner-mode">Когда показывать</Label><select id="status-banner-mode" name="statusBannerMode" required defaultValue={settings.statusBannerMode} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="ALWAYS">Показывать всегда</option><option value="OPEN">Только во время работы</option><option value="CLOSED">Только в нерабочее время</option><option value="HIDDEN">Не показывать</option></select><p className="mt-2 text-xs leading-5 text-muted-foreground">Режим учитывает расписание и состояние приёма заказов.</p></div>
            <div><Label htmlFor="status-banner-text">Текст плашки</Label><Input id="status-banner-text" name="statusBannerText" maxLength={180} defaultValue={settings.statusBannerText} placeholder="Пустое поле показывает текущий статус" className="mt-2" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Оставьте пустым, чтобы автоматически показывать статус ресторана.</p></div>
          </fieldset>
          <Button type="submit" className="rounded-full">Сохранить оформление</Button>
        </form>
      </section>

      {/* Раздел 2: отображение футера на страницах */}
      <section className="mb-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ВИТРИНА</p><h2 className="font-display mt-2 text-2xl">Отображение футера</h2><p className="mt-2 text-xs leading-5 text-muted-foreground">Настройки независимы для разделов сайта. Для страниц товаров и категорий параметр применяется ко всем страницам соответствующего типа.</p></div>
        <form action={updateFooterVisibilityAction} className="space-y-5">
          <fieldset className="grid gap-3 md:grid-cols-2">
            {/* Подпись группы только для скринридеров */}
            <legend className="sr-only">Показывать футер на страницах</legend>
            {/* По одному переключателю на каждую страницу; по умолчанию футер включён */}
            {STORE_FOOTER_PAGES.map((page) => (
              <label key={page.key} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-background p-4">
                <input type="checkbox" name={`footer-${page.key}`} defaultChecked={footerVisibility[page.key] ?? true} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{page.label}</span>
                  <span className="mt-1 block text-xs leading-5 text-muted-foreground">Показывать футер · {page.path}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <Button type="submit" className="rounded-full">Сохранить отображение футера</Button>
        </form>
      </section>

      {/* Раздел 3: доставка, зона и самовывоз */}
      <section className="mb-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ЛОГИСТИКА</p><h2 className="font-display mt-2 text-2xl">Доставка и самовывоз</h2><p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">Все способы получения, зона, правила расчёта и параметры Yandex Go управляются здесь. Отключите доставку, чтобы оставить для клиентов только самовывоз.</p></div>
        <form action={updateDeliverySettingsAction} className="flex flex-col gap-5">
          <fieldset className="grid gap-3 rounded-2xl border border-border/70 p-4 sm:grid-cols-2">
            <legend className="px-1 text-xs font-semibold">Способы получения</legend>
            <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="deliveryEnabled" defaultChecked={delivery.deliveryEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Включить доставку</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Показывать доставку при оформлении заказа.</span></span></label>
            <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="pickupEnabled" defaultChecked={delivery.pickupEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Включить самовывоз</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Оставить получение заказа в ресторане.</span></span></label>
          </fieldset>

          <fieldset className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4 sm:p-5">
            <legend className="px-1 text-xs font-semibold">Адрес ресторана и зона доставки</legend>
            <div><Label htmlFor="restaurant-address">Адрес ресторана</Label><Input id="restaurant-address" name="restaurantAddress" defaultValue={delivery.restaurantAddress} className="mt-2" placeholder="Город, улица, дом" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Нужен для маршрута Яндекс Go. Укажите город, улицу и дом; квартиру добавлять не нужно.</p></div>
            <DeliveryZoneMap initialLatitude={delivery.latitude} initialLongitude={delivery.longitude} initialRadiusKm={Number(delivery.radiusKm)} />
          </fieldset>

          <fieldset className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4 sm:p-5">
            <legend className="px-1 text-xs font-semibold">Способ расчёта стоимости</legend>
            <div><Label htmlFor="delivery-calculation-mode">Тариф доставки</Label><select id="delivery-calculation-mode" name="calculationMode" required defaultValue={delivery.calculationMode} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm sm:max-w-xl"><option value="DISTANCE">Ручной тариф по километражу</option><option value="YANDEX_GO">Яндекс Go — цена через API</option></select><p className="mt-2 text-xs leading-5 text-muted-foreground">В режиме Яндекс Go доставка внутри указанного радиуса бесплатная. За его пределами стоимость рассчитывается сервисом Яндекс Доставки.</p></div>
            <div className="grid gap-4 md:grid-cols-2">
              <div><Label htmlFor="extra-km-fee">Цена за километр, ₽</Label><Input id="extra-km-fee" name="extraKmFee" type="number" min={0} step="0.01" required defaultValue={delivery.extraKmFee} className="mt-2" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Используется только при ручном расчёте.</p></div>
              <div><Label htmlFor="minimum-order">Порог бесплатной доставки вручную, ₽</Label><Input id="minimum-order" name="minimumOrder" type="number" min={0} step="0.01" required defaultValue={delivery.minimumOrder} className="mt-2" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Для ручного тарифа доставка станет бесплатной от этой суммы.</p></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="deliveryPerKmEnabled" defaultChecked={delivery.deliveryPerKmEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Включить ручной тариф</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Выключенный ручной тариф делает доставку бесплатной при любом расстоянии.</span></span></label>
              <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="freeDeliveryThresholdEnabled" defaultChecked={delivery.freeDeliveryThresholdEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Применять ручной порог бесплатной доставки</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Используется только при ручном тарифе.</span></span></label>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4 sm:p-5">
            <legend className="px-1 text-xs font-semibold">Плагин Яндекс Go</legend>
            <div className="flex flex-col gap-2"><Label htmlFor="yandex-go-token">OAuth-токен Яндекс Доставки</Label><Input id="yandex-go-token" name="yandexGoOAuthToken" type="password" autoComplete="new-password" maxLength={2048} placeholder={yandexGoConfigured ? "Токен сохранён — оставьте пустым, чтобы не менять" : "Вставьте OAuth-токен из кабинета Яндекс Доставки"} /><p className="text-xs leading-5 text-muted-foreground">Токен шифруется и остаётся на сервере. Получите его в кабинете Яндекс Доставки в разделе интеграций; после сохранения значение не показывается.</p><label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="clearYandexGoOAuthToken" className="size-4" />Удалить сохранённый токен</label><p className={`text-xs ${yandexGoConfigured ? "text-foreground" : "text-muted-foreground"}`}>{yandexGoConfigured ? "Токен Яндекс Go подключён." : "Токен пока не задан; за пределами зоны API-расчёт недоступен."}</p></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="yandex-go-pricing-mode">Кто оплачивает тариф за пределами зоны</Label><select id="yandex-go-pricing-mode" name="yandexGoPricingMode" required defaultValue={delivery.yandexGoPricingMode} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="PASS_THROUGH">Покупатель оплачивает всю цену Яндекс Go</option><option value="PERCENT_SUBSIDY">Магазин покрывает процент от суммы заказа</option></select></div>
              <div><Label htmlFor="yandex-go-subsidy-percent">Доля магазина, %</Label><Input id="yandex-go-subsidy-percent" name="yandexGoSubsidyPercent" type="number" min={0} max={100} step={1} required defaultValue={delivery.yandexGoSubsidyPercent} className="mt-2" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Например, 5% от заказа 10&nbsp;000 ₽ — 500 ₽ покрывает магазин; остаток оплачивает покупатель. Компенсация не может превышать цену доставки.</p></div>
              <div><Label htmlFor="yandex-go-subsidy-minimum">Минимальная сумма заказа для компенсации, ₽</Label><Input id="yandex-go-subsidy-minimum" name="yandexGoSubsidyMinimumOrder" type="number" min={0} step="0.01" required defaultValue={delivery.yandexGoSubsidyMinimumOrder} className="mt-2" /><p className="mt-2 text-xs leading-5 text-muted-foreground">0 ₽ — применять компенсацию при любой сумме. Ниже порога покупатель оплачивает полную цену Яндекс Go.</p></div>
              <div><Label htmlFor="yandex-go-taxi-class">Класс доставки</Label><select id="yandex-go-taxi-class" name="yandexGoTaxiClass" required defaultValue={delivery.yandexGoTaxiClass} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="courier">Курьер</option><option value="express">Экспресс</option><option value="cargo">Грузовой тариф</option></select></div>
              <div><Label htmlFor="yandex-go-cargo-type">Тип кузова для грузового тарифа</Label><select id="yandex-go-cargo-type" name="yandexGoCargoType" required defaultValue={delivery.yandexGoCargoType} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="van">Малый (van)</option><option value="lcv_m">Средний (lcv_m)</option><option value="lcv_l">Большой (lcv_l)</option><option value="lcv_xl">XL (lcv_xl)</option></select></div>
              <div><Label htmlFor="yandex-go-cargo-loaders">Грузчики</Label><select id="yandex-go-cargo-loaders" name="yandexGoCargoLoaders" required defaultValue={delivery.yandexGoCargoLoaders} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value={0}>Без грузчиков</option><option value={1}>1 грузчик</option><option value={2}>2 грузчика</option></select></div>
            </div>
            <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Дополнительные требования Яндекс Go</legend>
              <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="yandexGoProCourier" defaultChecked={delivery.yandexGoProCourier} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Опытный курьер</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Параметр для тарифов «Курьер» и «Экспресс».</span></span></label>
              <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="yandexGoThermobag" defaultChecked={delivery.yandexGoThermobag} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Термосумка</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Передать опцию термосумки в API.</span></span></label>
              <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="yandexGoAutoCourier" defaultChecked={delivery.yandexGoAutoCourier} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Курьер на автомобиле</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Передать опцию auto_courier в API.</span></span></label>
              <label className="flex items-start gap-3 rounded-xl bg-secondary/35 p-4 text-sm"><input type="checkbox" name="yandexGoSkipDoorToDoor" defaultChecked={delivery.yandexGoSkipDoorToDoor} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong>Доставка только до подъезда</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Отключить опцию «до двери» в запросе тарифа.</span></span></label>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div><Label htmlFor="yandex-go-length">Упаковка: длина, м</Label><Input id="yandex-go-length" name="yandexGoPackageLength" type="number" min={0.01} max={5} step="0.01" required defaultValue={delivery.yandexGoPackageLength} className="mt-2" /></div>
              <div><Label htmlFor="yandex-go-width">Ширина, м</Label><Input id="yandex-go-width" name="yandexGoPackageWidth" type="number" min={0.01} max={5} step="0.01" required defaultValue={delivery.yandexGoPackageWidth} className="mt-2" /></div>
              <div><Label htmlFor="yandex-go-height">Высота, м</Label><Input id="yandex-go-height" name="yandexGoPackageHeight" type="number" min={0.01} max={5} step="0.01" required defaultValue={delivery.yandexGoPackageHeight} className="mt-2" /></div>
              <div><Label htmlFor="yandex-go-weight">Вес упаковки, кг</Label><Input id="yandex-go-weight" name="yandexGoPackageWeight" type="number" min={0.01} max={200} step="0.01" required defaultValue={delivery.yandexGoPackageWeight} className="mt-2" /></div>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">Параметры груза передаются в API как одна упаковка. Убедитесь, что указанные габариты соответствуют выбранному тарифу.</p>
          </fieldset>

          <p className={`rounded-xl px-4 py-3 text-xs leading-5 ${geocoderConfigured ? "bg-primary/5 text-foreground" : "bg-accent/10 text-foreground"}`}>{geocoderConfigured ? `Геокодер Яндекса подключён. Для определения зоны нужны адрес ресторана и координаты центра.${delivery.latitude === null || delivery.longitude === null ? " Центр зоны ещё не задан." : ""}` : "Для проверки зоны нужен отдельный API-ключ Яндекс Геокодера в разделе интеграций. Если он не настроен, адреса нельзя автоматически проверять по радиусу."}</p>
          <Button type="submit" className="w-fit rounded-full">Сохранить настройки доставки</Button>
        </form>
      </section>

      {/* Раздел 4: часы работы по дням недели */}
      <section className="mb-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">РАСПИСАНИЕ</p><h2 className="font-display mt-2 text-2xl">Часы работы</h2><p className="mt-2 text-xs text-muted-foreground">Можно указать несколько интервалов через запятую, например 11:00–15:00, 17:00–23:00.</p></div>
        <form action={updateWorkingHoursAction} className="space-y-3">
          {/* Строка на каждый день: интервалы и флажок «Выходной» */}
          {weekDays.map((label, weekday) => { const day = byWeekday.get(weekday); return <div key={weekday} className="grid gap-3 rounded-2xl border border-border/70 p-3 sm:grid-cols-[150px_1fr_auto] sm:items-center"><Label htmlFor={`intervals-${weekday}`} className="text-xs">{label}</Label><Input id={`intervals-${weekday}`} name={`intervals-${weekday}`} defaultValue={intervalText(day?.intervals)} placeholder="11:00–23:00" className="text-xs" /><label className="flex items-center gap-2 text-xs"><input type="checkbox" name={`closed-${weekday}`} defaultChecked={day?.isClosed ?? false} className="size-4 accent-[var(--store-primary)]" />Выходной</label></div> })}
          <Button type="submit" className="rounded-full">Сохранить расписание</Button>
        </form>
      </section>

      {/* Раздел 5: реквизиты оплаты переводом */}
      <section className="mb-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ПЕРЕВОД</p><h2 className="font-display mt-2 text-2xl">Реквизиты оплаты</h2><p className="mt-2 text-xs text-muted-foreground">Ссылки и QR появятся после подтверждения заказа. Не сохраняйте секреты платёжных сервисов в этих полях.</p></div>
        <form action={updatePaymentSettingsAction} className="space-y-5">
          {/* Банк, получатель, номер для перевода и инструкция */}
          <div className="grid gap-4 md:grid-cols-2"><div><Label htmlFor="bank-name">Банк</Label><Input id="bank-name" name="bankName" maxLength={100} defaultValue={payment.bankName} className="mt-2" /></div><div><Label htmlFor="recipient-name">Получатель</Label><Input id="recipient-name" name="recipientName" maxLength={140} defaultValue={payment.recipientName} className="mt-2" /></div><div className="md:col-span-2"><Label htmlFor="transfer-details">Номер карты или телефона для перевода</Label><Input id="transfer-details" name="transferDetails" maxLength={180} defaultValue={payment.transferDetails} className="mt-2" /></div><div className="md:col-span-2"><Label htmlFor="payment-instructions">Инструкция</Label><Textarea id="payment-instructions" name="instructions" maxLength={500} defaultValue={payment.instructions} className="mt-2 min-h-20" /><p className="mt-2 text-xs leading-5 text-muted-foreground">Текст можно изменить или оставить скрытым для покупателя.</p></div><label className="md:col-span-2 flex items-start gap-3 rounded-xl bg-secondary/40 p-4"><input id="show-payment-instructions" type="checkbox" name="showInstructions" defaultChecked={payment.showInstructions} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong className="text-sm">Показывать инструкцию после оформления</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Если снять отметку, реквизиты и QR-код останутся доступны, а текст инструкции не появится.</span></span></label></div>
          {/* QR-код оплаты */}
          <div><Label>QR-код оплаты</Label><div className="mt-2"><ImageUrlField name="qrCodeImage" initialUrl={payment.qrCodeImage ?? ""} label="QR-код для оплаты" /></div></div>
          <Button type="submit" className="rounded-full">Сохранить реквизиты</Button>
        </form>
      </section>

      {/* Раздел 6: интеграции (Telegram и Яндекс Карты) */}
      <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ПОДКЛЮЧЕНИЯ</p><h2 className="font-display mt-2 text-2xl">Интеграции</h2><p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground">Ключи шифруются перед сохранением в SQLite и не показываются после сохранения. Для Telegram укажите токен бота и chat ID; ключ Яндекса используется для подсказок и расчёта расстояния.</p></div>
        <form action={updateIntegrationSettingsAction} className="flex flex-col gap-6">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Карточка Telegram */}
            <section className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4 sm:p-5">
              <div><h3 className="font-semibold">Telegram Bot API</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Тестовое сообщение отправится в указанный чат.</p></div>
              {/* Токен бота: сохранённое значение не показывается */}
              <div className="flex flex-col gap-2"><Label htmlFor="telegram-bot-token">Токен бота</Label><Input id="telegram-bot-token" name="telegramBotToken" type="password" autoComplete="new-password" maxLength={256} placeholder={telegramConfigured ? "Токен сохранён — оставьте пустым, чтобы не менять" : "Токен от BotFather"} /><p className="text-[11px] text-muted-foreground">{telegramConfigured ? "Токен сохранён и скрыт." : "Токен останется только на сервере."}</p></div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="clearTelegramBotToken" className="size-4" />Удалить сохранённый токен</label>
              {/* Chat ID или имя канала */}
              <div className="flex flex-col gap-2"><Label htmlFor="telegram-chat-id">Chat ID или @канал</Label><Input id="telegram-chat-id" name="telegramChatId" defaultValue={integrations.telegramChatId ?? ""} maxLength={128} placeholder="Например, -1001234567890 или @restaurant_orders" /></div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="clearTelegramChatId" className="size-4" />Очистить chat ID</label>
              <label className="flex items-start gap-3 rounded-xl bg-secondary/40 p-4"><input type="checkbox" name="telegramOrderNotificationsEnabled" defaultChecked={integrations.telegramOrderNotificationsEnabled} className="mt-1 size-4 shrink-0 accent-[var(--store-primary)]" /><span><strong className="text-sm">Отправлять уведомления о новых заказах</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">Владелец получит подробное сообщение по сохранённому шаблону. Тестовое сообщение можно отправить отдельно.</span></span></label>
              {/* Статус подключения и кнопка тестового сообщения */}
              <div className="flex flex-wrap items-center justify-between gap-3"><p className={`text-xs ${telegramConfigured ? "text-foreground" : "text-muted-foreground"}`}>{telegramConfigured ? "Бот настроен." : "Бот пока не подключён."}</p><TelegramTestButton configured={telegramConfigured} /></div>
            </section>
            {/* Карточка Яндекс Карт */}
            <section className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4 sm:p-5">
              <div><h3 className="font-semibold">Яндекс Карты</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Доступ Geosuggest и Geocoder проверяется отдельно: ключ может разрешать подсказки, но отклонять геокодирование. Заказы при сбое не блокируются и отмечаются для ручной проверки.</p></div>
              {/* API-ключ: сохранённое значение не показывается */}
              <div className="flex flex-col gap-2"><Label htmlFor="yandex-geocoder-api-key">API-ключ Яндекса</Label><Input id="yandex-geocoder-api-key" name="yandexGeocoderApiKey" type="password" autoComplete="new-password" maxLength={256} placeholder={geocoderConfigured ? "Ключ сохранён — оставьте пустым, чтобы не менять" : "Вставьте API-ключ"} /><p className="text-[11px] text-muted-foreground">{geocoderConfigured ? "Ключ сохранён и скрыт." : "Ключ используется только на сервере."}</p></div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="clearYandexGeocoderApiKey" className="size-4" />Удалить сохранённый ключ</label>
              {/* Статус подключения и кнопка проверки */}
              <div className="flex flex-wrap items-center justify-between gap-3"><p className={`text-xs ${geocoderConfigured ? "text-foreground" : "text-muted-foreground"}`}>{geocoderConfigured ? "Подсказки адреса настроены." : "Ключ Яндекса не задан."}</p><YandexTestButton configured={geocoderConfigured} /></div>
            </section>
          </div>
          {/* Редактор шаблона сообщения о новом заказе */}
          <TelegramTemplateEditor initialTemplate={integrations.telegramOrderTemplate} storeName={settings.name} />
          <Button type="submit" className="w-fit rounded-full">Сохранить интеграции</Button>
        </form>
      </section>
    </div>
  )
}
