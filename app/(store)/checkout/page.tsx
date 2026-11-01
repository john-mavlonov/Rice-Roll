// Тип метаданных страницы
import type { Metadata } from "next"
// Форма оформления заказа (клиентский компонент)
import { CheckoutForm } from "@/components/shop/checkout-form"
// Уведомление о том, что база не настроена
import { DatabaseNotice } from "@/components/shop/database-notice"
// Расчёт: открыт ли ресторан сейчас
import { getRestaurantStatus } from "@/lib/schedule"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"

// Заголовок вкладки браузера
export const metadata: Metadata = { title: "Оформление заказа" }
// Страница всегда строится заново
export const dynamic = "force-dynamic"

// Страница оформления заказа
export default async function CheckoutPage() {
  // Загружаем настройки, график и доставку
  const context = await getStoreContext()
  // Если база не готова — оформить заказ нельзя, показываем подсказку
  if (!context.databaseReady) return <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"><DatabaseNotice /></div>
  // Текущий статус ресторана (открыт или закрыт)
  const status = getRestaurantStatus(context.settings, context.workingHours)
  return (
    // Общий контейнер страницы
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
      {/* Заголовок страницы */}
      <header className="mb-8 max-w-2xl"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ПОСЛЕДНИЙ ШАГ</p><h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">Оформление заказа</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Мы проверим актуальность блюд и подтвердим детали перед приготовлением.</p></header>
      {/* Форма заказа получает статус, настройки доставки и признак подключённого геокодера */}
      <CheckoutForm status={status} delivery={context.delivery} geocoderConfigured={context.geocoderConfigured} />
    </div>
  )
}
