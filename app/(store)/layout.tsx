// Типы для CSS-стилей и дочерних элементов
import type { ReactNode } from "react"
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

// Страница всегда строится заново
export const dynamic = "force-dynamic"

// Общий макет всех страниц витрины
export default async function StoreLayout({ children }: { children: ReactNode }) {
  // Параллельно загружаем настройки магазина и страницы для футера
  const [context, footerPages] = await Promise.all([getStoreContext(), getFooterInfoPages()])
  // Цвета бренда из настроек
  const brandStyle = getBrandStyle(context.settings)

  return (
    // Корневой блок: применяем цвета бренда и фон
    <div id="store-brand-root" style={brandStyle} className="min-h-dvh bg-background text-foreground">
      <ShopProviders brandStyle={brandStyle}>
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
