// Тип метаданных страницы
import type { Metadata } from "next"
// История заказов (клиентский компонент, данные берутся из браузера)
import { OrderHistory } from "@/components/shop/order-history"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"
import { getCustomerDataCookiePluginSettings } from "@/lib/customer-data-cookie"

// Заголовок вкладки браузера
export const metadata: Metadata = { title: "История заказов" }

// Страница «История заказов»
export default async function HistoryPage() {
  // Настройки магазина и плагина повтора
  const [{ settings, payment, delivery }, customerDataPlugin] = await Promise.all([getStoreContext(), getCustomerDataCookiePluginSettings()])

  return (
    // Общий контейнер страницы
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
      {/* Заголовок страницы */}
      <header className="mb-8 max-w-2xl"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">НА ЭТОМ УСТРОЙСТВЕ</p><h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">История заказов</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Сохраняем ваши заказы в браузере, чтобы любимое можно было повторить в один шаг.</p></header>
      {/* Список заказов с учётом часового пояса магазина */}
      <OrderHistory timeZone={settings.timeZone} payment={payment} customerDataPluginEnabled={customerDataPlugin.enabled} restaurantAddress={settings.address || delivery.restaurantAddress} />
    </div>
  )
}
