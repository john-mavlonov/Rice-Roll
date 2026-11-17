// Тип метаданных страницы
import type { Metadata } from "next"
// Ссылки между страницами
import Link from "next/link"
// Показ страницы 404
import { notFound } from "next/navigation"
// Иконки интерфейса
import { Check, MapPin, Store } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"
// Уведомление о том, что база не настроена
import { DatabaseNotice } from "@/components/shop/database-notice"
// Клиент базы и проверка, что база настроена
import { prisma, isDatabaseConfigured } from "@/lib/db"
// Форматирование даты и цены
import { formatDateTime, formatPrice } from "@/lib/format"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"
import { getTwoGisSearchUrl } from "@/lib/map-links"
import { PaymentInstructionDialog } from "@/components/shop/payment-instruction-dialog"
import { hasPaymentInstructionContent } from "@/lib/payment-settings"
import { DEFAULT_PAYMENT_SETTINGS } from "@/lib/site-config"
import { getOrderAccessVerifier } from "@/lib/order-access"

// Заголовок вкладки браузера
export const metadata: Metadata = { title: "Заказ оформлен" }
// Страница всегда строится заново
export const dynamic = "force-dynamic"

// Параметры адреса: номер заказа
type RouteParams = Promise<{ orderNumber: string }>

// Страница «Заказ принят»
export default async function OrderSuccessPage({ params }: { params: RouteParams }) {
  // Номер заказа из адреса
  const { orderNumber } = await params
  // Если база не настроена — подсказка
  if (!isDatabaseConfigured()) return <div className="mx-auto max-w-3xl px-4 py-12"><DatabaseNotice /></div>

  // Данные заказа и настройки оплаты
  let order
  let payment
  try {
    // Загружаем заказ и реквизиты оплаты параллельно (берём только нужные поля)
    ;[order, payment] = await Promise.all([
      prisma.order.findUnique({ where: { orderNumber }, select: { id: true, phone: true, orderNumber: true, fulfillment: true, paymentMethod: true, total: true, discountAmount: true, outOfZone: true, addressVerificationStatus: true, scheduledFor: true, createdAt: true } }),
      prisma.paymentSettings.findUnique({ where: { id: "default" } }),
    ])
  } catch {
    // Ошибка базы — показываем подсказку
    return <div className="mx-auto max-w-3xl px-4 py-12"><DatabaseNotice /></div>
  }
  // Заказ не найден или не принадлежит этому браузеру — одинаковый 404
  if (!order) notFound()
  const access = await getOrderAccessVerifier()
  if (!access.canAccess(order)) notFound()
  const paymentSettings = { ...DEFAULT_PAYMENT_SETTINGS, ...payment }
  const showAutomaticPaymentInstruction = order.paymentMethod === "TRANSFER"
    && paymentSettings.enabled
    && paymentSettings.showInstructions
    && hasPaymentInstructionContent(paymentSettings)
  // Настройки магазина (нужен часовой пояс)
  const { settings, delivery } = await getStoreContext()
  const restaurantAddress = settings.address || delivery.restaurantAddress

  return (
    // Узкий контейнер по центру
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      {/* Карточка заказа */}
      <section className="overflow-hidden rounded-[2rem] border border-border/70 bg-card">
        {/* Цветная шапка с галочкой и номером заказа */}
        <div className="bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-12">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-foreground/15"><Check aria-hidden="true" /></span>
          <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.2em] opacity-75">{order.scheduledFor ? "ПРЕДЗАКАЗ ПРИНЯТ" : "ЗАКАЗ ПРИНЯТ"}</p>
          <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{order.scheduledFor ? "Предзаказ принят" : "Спасибо, мы уже готовим"}</h1>
          <p className="mt-4 text-sm opacity-80">Номер заказа <span className="font-semibold">{order.orderNumber}</span></p>
        </div>
        <div className="space-y-5 p-6 sm:p-10">
          {/* Способ получения и сумма к оплате */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-secondary/20 p-4"><div className="flex items-center gap-3">{order.fulfillment === "PICKUP" ? <Store aria-hidden="true" /> : <MapPin aria-hidden="true" />}<span className="text-sm font-medium">{order.fulfillment === "PICKUP" ? "Самовывоз" : "Доставка"}</span></div><div className="text-right"><p className="text-xs text-foreground">К оплате</p><p className="font-display text-2xl font-semibold tabular-nums">{formatPrice(order.total.toString())}</p></div></div>
          {Number(order.discountAmount.toString()) > 0 && <p className="text-sm text-muted-foreground">Учтена скидка при самовывозе: −{formatPrice(order.discountAmount.toString())}</p>}
          {order.scheduledFor && <p className="rounded-2xl border border-primary/20 bg-secondary/30 p-4 text-sm leading-6"><span className="font-semibold">Время получения: </span>{formatDateTime(order.scheduledFor, settings.timeZone)}</p>}
          {/* Адрес самовывоза с ссылкой на 2ГИС */}
          {order.fulfillment === "PICKUP" && (
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-6">
              <p className="font-semibold">Адрес самовывоза</p>
              {restaurantAddress ? (
                <a href={getTwoGisSearchUrl(restaurantAddress)} target="_blank" rel="noopener noreferrer" aria-label={`Открыть адрес самовывоза в 2ГИС: ${restaurantAddress}`} className="mt-2 inline-flex items-center gap-2 font-medium text-primary underline underline-offset-4 hover:opacity-80">
                  <MapPin aria-hidden="true" className="size-4" />
                  {restaurantAddress}
                </a>
              ) : <p className="mt-2 text-muted-foreground">Адрес нужно уточнить у ресторана.</p>}
            </div>
          )}
          {/* Вне зоны покупатель самостоятельно заказывает курьера к ресторану */}
          {order.outOfZone && <div className="rounded-2xl border border-store-accent/40 bg-store-accent/10 p-4 text-sm leading-6">Адрес вне зоны доставки. Закажите курьера самостоятельно на адрес ресторана{restaurantAddress ? <>: <a href={getTwoGisSearchUrl(restaurantAddress)} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">{restaurantAddress}</a></> : "; адрес нужно уточнить у ресторана"}. Стоимость курьера оплачивается отдельно и не входит в сумму заказа.</div>}
          {/* Предупреждение: адрес не удалось проверить автоматически */}
          {order.fulfillment === "DELIVERY" && order.addressVerificationStatus === "MANUAL_REVIEW" && <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm leading-6">Не удалось проверить адрес автоматически. Заказ принят; менеджер уточнит детали доставки перед подтверждением.</div>}
          {/* Инструкция открывается только для перевода, активного плагина и включённого автопоказа. */}
          {showAutomaticPaymentInstruction && <PaymentInstructionDialog payment={paymentSettings} paymentMethod={order.paymentMethod} autoOpen />}
          {order.paymentMethod === "TRANSFER" && paymentSettings.enabled && paymentSettings.showInstructions && !hasPaymentInstructionContent(paymentSettings) && (
            <div className="rounded-2xl border border-border p-5">
              <h2 className="font-display text-xl">Оплата переводом</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Реквизиты ещё не настроены. Мы свяжемся с вами для подтверждения оплаты.</p>
            </div>
          )}
          {order.paymentMethod === "CASH" && <p className="rounded-2xl bg-secondary/20 p-4 text-sm">Оплата наличными при получении заказа.</p>}
          {/* Время создания заказа в часовом поясе магазина */}
          <p className="text-xs text-muted-foreground">Создан: {formatDateTime(order.createdAt, settings.timeZone)}</p>
          {/* Кнопки: вернуться в меню или открыть историю заказов */}
          <div className="flex flex-wrap gap-3 pt-1"><Button nativeButton={false} render={<Link href="/catalog" />} className="rounded-full">Вернуться в меню</Button><Button nativeButton={false} render={<Link href="/history" />} variant="outline" className="rounded-full">История заказов</Button></div>
        </div>
      </section>
    </div>
  )
}
