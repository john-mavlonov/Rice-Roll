// Тип метаданных страницы
import type { Metadata } from "next"
// Форма оформления заказа (клиентский компонент)
import { CheckoutForm } from "@/components/shop/checkout-form"
// Уведомление о том, что база не настроена
import { DatabaseNotice } from "@/components/shop/database-notice"
// Расчёт: открыт ли ресторан сейчас
import { getPreorderDateBounds, getRestaurantStatus } from "@/lib/schedule"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"
import { getCustomerDataCookieState } from "@/lib/customer-data-cookie"

// Заголовок вкладки браузера
export const metadata: Metadata = { title: "Оформление заказа" }
// Страница всегда строится заново
export const dynamic = "force-dynamic"

// Страница оформления заказа
export default async function CheckoutPage() {
  // Загружаем настройки магазина и сохранённые данные браузера
  const [context, customerData] = await Promise.all([getStoreContext({ includeIntegrationConfig: true }), getCustomerDataCookieState()])
  // Если база не готова — оформить заказ нельзя, показываем подсказку
  if (!context.databaseReady) return <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"><DatabaseNotice /></div>
  // Текущий статус ресторана (открыт или закрыт)
  const status = getRestaurantStatus(context.settings, context.workingHours)
  const hasWorkingIntervals = context.workingHours.some((day) => !day.isClosed && Array.isArray(day.intervals) && day.intervals.length > 0)
  const preordersEnabled = context.settings.preordersEnabled && context.settings.acceptingOrders && hasWorkingIntervals
  const now = new Date()
  const preorderDateBounds = getPreorderDateBounds(now, context.settings.timeZone)
  return (
    // Общий контейнер страницы
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
      {/* Заголовок страницы */}
      <header className="mb-8 max-w-2xl"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ПОСЛЕДНИЙ ШАГ</p><h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">Оформление заказа</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Мы проверим актуальность блюд и подтвердим детали перед приготовлением.</p></header>
      {/* Форма заказа получает статус, настройки доставки и признак подключённого геокодера */}
      <CheckoutForm status={status} delivery={context.delivery} payment={context.payment} restaurantAddress={context.settings.address || context.delivery.restaurantAddress} geocoderConfigured={context.geocoderConfigured} customerDataCookieEnabled={customerData.enabled} customerProfile={customerData.profile} preordersEnabled={preordersEnabled} preorderIntervalMinutes={context.settings.preorderIntervalMinutes} deliveryPreorderLeadMinutes={context.settings.deliveryPreorderLeadMinutes} pickupPreorderLeadMinutes={context.settings.pickupPreorderLeadMinutes} timeZone={context.settings.timeZone} nowIso={now.toISOString()} workingHours={context.workingHours} minPreorderDate={preorderDateBounds.minDate} maxPreorderDate={preorderDateBounds.maxDate} />
    </div>
  )
}
