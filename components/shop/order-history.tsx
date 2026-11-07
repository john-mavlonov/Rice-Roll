// Компонент интерактивный: история хранится в браузере
"use client"

// Хуки React
import { useEffect, useMemo, useState } from "react"
// SWR: запрос данных с кэшем
import useSWR from "swr"
import { useRouter } from "next/navigation"
// Иконки: часы, загрузка, повтор, удаление
import { Clock3, LoaderCircle, RotateCcw, Trash2 } from "lucide-react"
// Всплывающие уведомления
import { toast } from "sonner"
// Блок-сообщение
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
// Кнопка
import { Button } from "@/components/ui/button"
// Корзина и тип позиции корзины
import { useCart, type CartLine } from "@/components/shop/cart-context"
// Форматирование даты и цены
import { formatDateTime, formatPrice } from "@/lib/format"
// Тип товара витрины
import type { ProductCardData } from "@/lib/storefront"

// Позиция в истории заказа
type HistoryItem = { productId: string; name: string; imageUrl: string; imageAlt: string; quantity: number; price: string }
// Запись истории: заказ целиком
type HistoryOrder = { orderNumber: string; createdAt: string; fulfillment: "DELIVERY" | "PICKUP"; scheduledFor?: string | null; total: string; items: HistoryItem[] }
// Ответ сервера со списком актуальных товаров
type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }
// Ключ истории в localStorage (тот же, что использует форма оформления)
const storageKey = "nami-order-history-v1"
// Загрузчик товаров для SWR
const fetcher = async (url: string): Promise<ProductResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<ProductResponse>
}

// Читает историю из localStorage и отбрасывает некорректные записи
function readHistory(): HistoryOrder[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]")
    if (!Array.isArray(value)) return []
    // Запись должна иметь номер заказа и массив позиций; максимум 30 записей
    return value.filter((record): record is HistoryOrder => Boolean(record && typeof record === "object" && typeof record.orderNumber === "string" && Array.isArray(record.items))).slice(0, 30)
  } catch {
    return []
  }
}

// История заказов на этом устройстве с возможностью повторить заказ
export function OrderHistory({ timeZone, customerDataPluginEnabled }: { timeZone: string; customerDataPluginEnabled: boolean }) {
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

  // Повтор заказа: берём только блюда, которые всё ещё есть в меню, по актуальным ценам
  const repeatOrder = (order: HistoryOrder) => {
    const currentProducts = new Map((data?.products ?? []).map((product) => [product.id, product]))
    const nextItems: CartLine[] = order.items.flatMap((item) => {
      const product = currentProducts.get(item.productId)
      return product?.status === "ACTIVE" ? [{
        productId: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.imageUrl,
        imageAlt: product.imageAlt,
        price: product.price,
        quantity: item.quantity,
      }] : []
    })
    // Ни одного доступного блюда — повторять нечего
    if (!nextItems.length) {
      toast.error("Блюда из этого заказа больше недоступны")
      return
    }
    // Часть блюд пропала — предупреждаем
    if (nextItems.length < order.items.length) toast.warning("Часть блюд больше не доступна и не добавлена")
    // Включённый плагин ведёт к форме, где cookie-профиль сразу заполнит контакты
    replaceItems(nextItems)
    if (customerDataPluginEnabled) router.push("/checkout")
    else openCart()
  }

  // Пока история не прочитана — индикатор
  if (!hydrated) return <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle aria-label="Загружаем историю" className="animate-spin" /></div>

  // История пуста — подсказка
  if (!orders.length) {
    return <div className="rounded-[1.6rem] border border-dashed border-border px-6 py-16 text-center"><Clock3 className="mx-auto text-foreground" aria-hidden="true" /><h2 className="font-display mt-4 text-2xl">Заказов пока нет</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">После покупки история появится здесь на этом устройстве.</p></div>
  }

  return (
    <div className="space-y-5">
      {/* Кнопка очистки истории */}
      <div className="flex justify-end"><Button type="button" variant="ghost" size="sm" onClick={clearHistory}><Trash2 data-icon="inline-start" aria-hidden="true" />Очистить историю</Button></div>
      {/* Если база недоступна, повтор заказа отключён */}
      {data && !data.databaseReady && <Alert><AlertTitle>Повтор заказа пока недоступен</AlertTitle><AlertDescription>Настройте SQLite, чтобы проверить актуальность блюд и повторить покупку.</AlertDescription></Alert>}
      {/* Карточка каждого заказа */}
      {orders.map((order) => (
        <article key={order.orderNumber} className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 pb-4">
            {/* Номер, дата и способ получения */}
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ЗАКАЗ</p><h2 className="font-display mt-1 text-2xl">{order.orderNumber}</h2><p className="mt-1 text-xs text-muted-foreground">{formatDateTime(order.createdAt, timeZone)} · {order.fulfillment === "PICKUP" ? "самовывоз" : "доставка"}</p>{order.scheduledFor && <p className="mt-2 text-xs font-medium text-foreground">Предзаказ на {formatDateTime(order.scheduledFor, timeZone)}</p>}</div>
            {/* Сумма и кнопка повтора */}
            <div className="text-right"><p className="font-semibold tabular-nums">{formatPrice(order.total)}</p><Button type="button" size="sm" className="mt-3 rounded-full" disabled={!data?.databaseReady} onClick={() => repeatOrder(order)}><RotateCcw data-icon="inline-start" aria-hidden="true" />Повторить</Button></div>
          </div>
          {/* Состав заказа */}
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {order.items.map((item, index) => <li key={`${order.orderNumber}-${item.productId}-${index}`}>{item.name} × {item.quantity}</li>)}
          </ul>
        </article>
      ))}
    </div>
  )
}
