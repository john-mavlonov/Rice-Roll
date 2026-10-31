"use client"

import { useEffect, useMemo, useState } from "react"
import useSWR from "swr"
import { Clock3, LoaderCircle, RotateCcw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useCart, type CartLine } from "@/components/shop/cart-context"
import { formatDateTime, formatPrice } from "@/lib/format"
import type { ProductCardData } from "@/lib/storefront"

type HistoryItem = { productId: string; name: string; imageUrl: string; imageAlt: string; quantity: number; price: string }
type HistoryOrder = { orderNumber: string; createdAt: string; fulfillment: "DELIVERY" | "PICKUP"; total: string; items: HistoryItem[] }
type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }
const storageKey = "nami-order-history-v1"
const fetcher = async (url: string): Promise<ProductResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<ProductResponse>
}

function readHistory(): HistoryOrder[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]")
    if (!Array.isArray(value)) return []
    return value.filter((record): record is HistoryOrder => Boolean(record && typeof record === "object" && typeof record.orderNumber === "string" && Array.isArray(record.items))).slice(0, 30)
  } catch {
    return []
  }
}

export function OrderHistory({ timeZone }: { timeZone: string }) {
  const [orders, setOrders] = useState<HistoryOrder[]>([])
  const [hydrated, setHydrated] = useState(false)
  const { replaceItems, openCart } = useCart()
  const productIds = useMemo(() => [...new Set(orders.flatMap((order) => order.items.map((item) => item.productId)).filter(Boolean))], [orders])
  const key = hydrated && productIds.length ? `/api/products?ids=${encodeURIComponent(productIds.join(","))}` : null
  const { data } = useSWR<ProductResponse>(key, fetcher)

  useEffect(() => {
    setOrders(readHistory())
    setHydrated(true)
  }, [])

  const clearHistory = () => {
    setOrders([])
    try { window.localStorage.removeItem(storageKey) } catch { /* Keep the current page usable without storage. */ }
    toast.success("История на этом устройстве очищена")
  }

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
    if (!nextItems.length) {
      toast.error("Блюда из этого заказа больше недоступны")
      return
    }
    if (nextItems.length < order.items.length) toast.warning("Часть блюд больше не доступна и не добавлена")
    replaceItems(nextItems)
    openCart()
  }

  if (!hydrated) return <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle aria-label="Загружаем историю" className="animate-spin" /></div>

  if (!orders.length) {
    return <div className="rounded-[1.6rem] border border-dashed border-border px-6 py-16 text-center"><Clock3 className="mx-auto text-store-primary" aria-hidden="true" /><h2 className="font-display mt-4 text-2xl">Заказов пока нет</h2><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">После покупки история появится здесь на этом устройстве.</p></div>
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end"><Button type="button" variant="ghost" size="sm" onClick={clearHistory}><Trash2 data-icon="inline-start" aria-hidden="true" />Очистить историю</Button></div>
      {data && !data.databaseReady && <Alert><AlertTitle>Повтор заказа пока недоступен</AlertTitle><AlertDescription>Настройте SQLite, чтобы проверить актуальность блюд и повторить покупку.</AlertDescription></Alert>}
      {orders.map((order) => (
        <article key={order.orderNumber} className="rounded-[1.5rem] border border-border/70 bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 pb-4">
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">ЗАКАЗ</p><h2 className="font-display mt-1 text-2xl">{order.orderNumber}</h2><p className="mt-1 text-xs text-muted-foreground">{formatDateTime(order.createdAt, timeZone)} · {order.fulfillment === "PICKUP" ? "самовывоз" : "доставка"}</p></div>
            <div className="text-right"><p className="font-semibold tabular-nums">{formatPrice(order.total)}</p><Button type="button" size="sm" className="mt-3 rounded-full" disabled={!data?.databaseReady} onClick={() => repeatOrder(order)}><RotateCcw data-icon="inline-start" aria-hidden="true" />Повторить</Button></div>
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {order.items.map((item, index) => <li key={`${order.orderNumber}-${item.productId}-${index}`}>{item.name} × {item.quantity}</li>)}
          </ul>
        </article>
      ))}
    </div>
  )
}
