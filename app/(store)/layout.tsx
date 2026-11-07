// Типы для CSS-стилей и дочерних элементов
import type { CSSProperties, ReactNode } from "react"
// Иконки часов и геометки
import { Clock3, MapPin } from "lucide-react"
// Общие провайдеры: корзина, избранное, недавно просмотренное
import { ShopProviders } from "@/components/shop/shop-providers"
// Шапка сайта
import { SiteHeader } from "@/components/shop/site-header"
// Подвал сайта
import { SiteFooter } from "@/components/shop/site-footer"
// Обёртка подвала (скрывает его на нужных страницах)
import { StoreFooter } from "@/components/shop/store-footer"
// Нижняя навигация для телефонов
import { MobileNav } from "@/components/shop/mobile-nav"
// Настраиваемая кнопка перехода во внешний чат
import { ContactWidget } from "@/components/shop/contact-widget"
// Всплывающие уведомления
import { Toaster } from "@/components/ui/sonner"
// Цвета бренда в виде CSS-переменных
import { getBrandStyle } from "@/lib/brand-style"
// Настройки магазина и страницы для футера
import { getFooterInfoPages, getStoreContext } from "@/lib/storefront"
// Статус ресторана и часы работы на сегодня
import { getRestaurantStatus, getTodayHoursLabel } from "@/lib/schedule"

// Страница всегда строится заново
export const dynamic = "force-dynamic"

// Общий макет всех страниц витрины
export default async function StoreLayout({ children }: { children: ReactNode }) {
  // Параллельно загружаем настройки магазина и страницы для футера
  const [context, footerPages] = await Promise.all([getStoreContext(), getFooterInfoPages()])
  // Цвета бренда из настроек
  const brandStyle = getBrandStyle(context.settings)
  // Статус ресторана; если база не готова — запасной текст
  const status = context.databaseReady
    ? getRestaurantStatus(context.settings, context.workingHours)
    : { isOpen: false, label: "Меню появится после настройки SQLite", nextOpening: null }
  // Режим показа верхней плашки статуса
  const statusBannerMode = context.settings.statusBannerMode
  // Показывать плашку: всегда, только когда открыто или только когда закрыто
  const showStatusBanner = statusBannerMode === "ALWAYS"
    || (statusBannerMode === "OPEN" && status.isOpen)
    || (statusBannerMode === "CLOSED" && !status.isOpen)
  // Текст плашки: из настроек или автоматический
  const statusBannerText = context.settings.statusBannerText.trim()
    || (context.databaseReady ? status.label : "Готовим после заказа · самовывоз")

  return (
    // Корневой блок: применяем цвета бренда и фон
    <div id="store-brand-root" style={brandStyle} className="min-h-dvh bg-background text-foreground">
      <ShopProviders brandStyle={brandStyle}>
        {/* Верхняя плашка со статусом, адресом и часами */}
        {showStatusBanner && (
          <div className="bg-primary text-primary-foreground">
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2 text-[11px] sm:px-6 lg:px-10">
              <p className="flex items-center gap-2 tracking-[0.02em]">
                {/* Цветная точка статуса */}
                <span className="size-1.5 rounded-full bg-store-accent" aria-hidden="true" />
                <span>{statusBannerText}</span>
              </p>
              {/* Адрес и часы работы (скрыты на телефонах) */}
              <div className="hidden items-center gap-5 text-primary-foreground/75 sm:flex">
                {context.settings.address && <span className="flex items-center gap-1.5"><MapPin aria-hidden="true" />{context.settings.address}</span>}
                <span className="flex items-center gap-1.5"><Clock3 aria-hidden="true" />{context.databaseReady ? getTodayHoursLabel(context.settings, context.workingHours) : "Часы работы настраиваются"}</span>
              </div>
            </div>
          </div>
        )}
        {/* Шапка сайта */}
        <SiteHeader settings={context.settings} />
        {/* Основное содержимое страницы; отступ снизу для мобильной навигации */}
        <main className="min-h-[65vh] pb-24 md:pb-0">{children}</main>
        {/* Подвал сайта */}
        <StoreFooter visibility={context.settings.footerVisibility}>
          <SiteFooter settings={context.settings} pages={footerPages} />
        </StoreFooter>
        {/* Нижняя навигация для телефонов */}
        <MobileNav storeName={context.settings.name} />
        {/* Настраиваемая ссылка на внешний чат */}
        <ContactWidget enabled={context.settings.contactWidgetEnabled} url={context.settings.contactWidgetUrl} icon={context.settings.contactWidgetIcon} customSvg={context.settings.contactWidgetCustomSvg} customSvgColor={context.settings.contactWidgetCustomSvgColor} customSvgSize={context.settings.contactWidgetCustomSvgSize} customSvgOffsetX={context.settings.contactWidgetCustomSvgOffsetX} customSvgOffsetY={context.settings.contactWidgetCustomSvgOffsetY} label={context.settings.contactWidgetLabel} />
      </ShopProviders>
      {/* Всплывающие уведомления в цветах бренда */}
      <Toaster position="top-right" richColors style={brandStyle} />
    </div>
  )
}
