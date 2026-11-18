// Компонент интерактивный: история хранится в браузере
"use client"

// Хуки React
import { useEffect, useMemo, useState } from "react"
// SWR: запрос данных с кэшем
import useSWR from "swr"
import { useRouter } from "next/navigation"
// Иконки: история, загрузка, адрес, очистка
import { Clock3, LoaderCircle, MapPin, Trash2 } from "lucide-react"
// Всплывающие уведомления
import { toast } from "sonner"
// Блок-сообщение
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
// Кнопка
import { Button, buttonVariants } from "@/components/ui/button"
import { OrderHistoryCard, type HistoryOrder } from "@/components/shop/order-history-card"
import { PaymentInstructionDialog } from "@/components/shop/payment-instruction-dialog"
// Корзина и тип позиции корзины
import { useCart, type CartLine } from "@/components/shop/cart-context"
// Форматирование цены
import { formatPrice } from "@/lib/format"
import { getTwoGisSearchUrl } from "@/lib/map-links"
// Тип товара витрины
import type { ProductCardData, PublicPaymentSettings } from "@/lib/storefront"

// Ответ сервера со списком актуальных товаров
type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }
type OrderSummariesResponse = { orders: Array<{ orderNumber: string; paymentMethod: "TRANSFER" | "CASH"; orderStatus: string; outOfZone: boolean; fulfillment: "DELIVERY" | "PICKUP" }> }
// Ключ истории в localStorage (тот же, что использует форма оформления)
const storageKey = "nami-order-history-v1"
// Загрузчик товаров для SWR
const fetcher = async (url: string): Promise<ProductResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<ProductResponse>
}
const orderSummariesFetcher = async (url: string): Promise<OrderSummariesResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error("Не удалось загрузить способы оплаты заказов")
  return response.json() as Promise<OrderSummariesResponse>
}

// Читает историю из localStorage и отбрасывает некорректные записи
function readHistory(): HistoryOrder[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]")
    if (!Array.isArray(value)) return []
    // Запись должна иметь номер заказа и массив позиций; максимум 30 записей
    return value
      .filter((record): record is HistoryOrder => Boolean(record && typeof record === "object" && typeof record.orderNumber === "string" && Array.isArray(record.items)))
      .slice(0, 30)
      .map((record) => ({
        ...record,
        paymentMethod: record.paymentMethod === "TRANSFER" || record.paymentMethod === "CASH" ? record.paymentMethod : undefined,
      }))
  } catch {
    return []
  }
}

// История заказов на этом устройстве с возможностью повторить заказ
export function OrderHistory({ timeZone, payment, customerDataPluginEnabled, restaurantAddress }: { timeZone: string; payment: PublicPaymentSettings; customerDataPluginEnabled: boolean; restaurantAddress: string }) {
  // Заказы из браузера
  const [orders, setOrders] = useState<HistoryOrder[]>([])
  // Прочитана ли история
  const [hydrated, setHydrated] = useState(false)
  const router = useRouter()
  const { replaceItems, openCart } = useCart()
  // Уникальные id всех товаров из истории, чтобы одним запросом проверить их актуальность
  const productIds = useMemo(() => [...new Set(orders.flatMap((order) => order.items.map((item) => item.productId)).filter(Boolean))], [orders])
  const key = hydrated && productIds.length ? `/api/products?ids=${encodeURIComponent(productIds.join(","))}` : null
  const { data } = useSWR<ProductResponse>(key, fetcher)
  const orderNumbers = useMemo(() => [...new Set(orders.map((order) => order.orderNumber))], [orders])
  const orderSummariesKey = hydrated && orderNumbers.length
    ? `/api/orders?orderNumbers=${encodeURIComponent(orderNumbers.join(","))}`
    : null
  const { data: orderSummariesData } = useSWR<OrderSummariesResponse>(orderSummariesKey, orderSummariesFetcher)
  const savedOrderSummaries = useMemo(() => new Map((orderSummariesData?.orders ?? []).map((order) => [order.orderNumber, order])), [orderSummariesData])

  // При первом показе читаем историю
  useEffect(() => {
    setOrders(readHistory())
    setHydrated(true)
  }, [])

  // Очистка истории на этом устройстве
  const clearHistory = () => {
    setOrders([])
    try { window.localStorage.removeItem(storageKey) } catch { /* Страница остаётся рабочей и без хранилища. */ }
    toast.success("История на этом устройстве очищена")
  }

  // Повтор заказа: используем актуальные товары, а при временной ошибке проверки — сохранённые данные заказа.
  const repeatOrder = (order: HistoryOrder) => {
    const currentProducts = new Map((data?.products ?? []).map((product) => [product.id, product]))
    const hasProductCheck = data?.databaseReady === true
    const nextItems: CartLine[] = order.items.flatMap((item) => {
      const product = currentProducts.get(item.productId)
      if (product?.status === "ACTIVE") return [{
        productId: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.imageUrl,
        imageAlt: product.imageAlt,
        price: product.price,
        quantity: item.quantity,
      }]

      // Корзина всё равно перепроверяется сервером при оформлении. Это позволяет повторить заказ,
      // даже если запрос проверки меню временно не ответил.
      if (!hasProductCheck && item.productId) return [{
        productId: item.productId,
        name: item.name,
        slug: "",
        imageUrl: item.imageUrl || "",
        imageAlt: item.imageAlt || item.name,
        price: item.price,
        quantity: item.quantity,
      }]
      return []
    })
    // Ни одного доступного блюда — повторять нечего
    if (!nextItems.length) {
      toast.error("Блюда из этого заказа больше недоступны")
      return
    }
    // Часть блюд пропала — предупреждаем
    if (nextItems.length < order.items.length) toast.warning("Часть блюд больше не доступна и не добавлена")
    if (!hasProductCheck) toast.warning("Актуальность блюд не удалось проверить. Проверьте корзину перед оформлением.")
    // Включённый плагин ведёт к форме, где cookie-профиль сразу заполнит контакты
    replaceItems(nextItems)
    if (customerDataPluginEnabled) router.push("/checkout")
    else openCart()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <a href={getTwoGisSearchUrl(restaurantAddress)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <MapPin data-icon="inline-start" aria-hidden="true" />Как добраться
          </a>
          <PaymentInstructionDialog payment={payment} paymentMethod="TRANSFER" triggerLabel="Инструкция по оплате" showUnavailableTrigger />
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={clearHistory}><Trash2 data-icon="inline-start" aria-hidden="true" />Очистить историю</Button>
      </div>
      {!hydrated ? (
        <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle aria-label="Загружаем историю" className="animate-spin" /></div>
      ) : !orders.length ? (
        <div className="rounded-[1.6rem] border border-dashed border-border px-6 py-16 text-center"><Clock3 className="mx-auto text-foreground" aria-hidden="true" /><h2 className="font-display mt-4 text-2xl">Заказов пока нет</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">После покупки история появится здесь на этом устройстве.</p></div>
      ) : (
        <>
          {/* Если база недоступна, повтор заказа отключён */}
          {data && !data.databaseReady && <Alert><AlertTitle>Повтор заказа пока недоступен</AlertTitle><AlertDescription>Настройте SQLite, чтобы проверить актуальность блюд и повторить покупку.</AlertDescription></Alert>}
          {/* Карточки заказов: краткая сводка ведёт к полной странице заказа */}
          {orders.map((order) => {
            const summary = savedOrderSummaries.get(order.orderNumber)
            const orderWithSummary = summary ? {
              ...order,
              fulfillment: summary.fulfillment,
              paymentMethod: summary.paymentMethod,
              orderStatus: summary.orderStatus,
              outOfZone: summary.outOfZone,
            } : order

            return <OrderHistoryCard
              key={order.orderNumber}
              order={orderWithSummary}
              timeZone={timeZone}
              restaurantAddress={restaurantAddress}
              canRepeat={order.items.some((item) => Boolean(item.productId))}
              onRepeat={() => repeatOrder(order)}
            />
          })}
        </>
      )}
    </div>
  )
}
