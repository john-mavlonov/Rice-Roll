"use client"

import Link from "next/link"
import { CourierPickupNotice } from "@/components/shop/courier-pickup-notice"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { AlertCircle, ArrowLeft, Banknote, CalendarDays, CreditCard, ExternalLink, LoaderCircle, MapPin, RotateCcw, Store, Truck } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { PaymentInstructionDialog } from "@/components/shop/payment-instruction-dialog"
import { useCart, type CartLine } from "@/components/shop/cart-context"
import { formatDateTime, formatPrice } from "@/lib/format"
import { getOrderStatusLabel } from "@/lib/order-status"
import { hasPaymentInstructionContent, type CheckoutPaymentMethod } from "@/lib/payment-settings"
import { getTwoGisSearchUrl } from "@/lib/map-links"
import type { ProductCardData, PublicPaymentSettings } from "@/lib/storefront"
import type { HistoryOrder } from "@/components/shop/order-history-card"

export type OrderDetailsData = {
  orderNumber: string
  createdAt: string
  fulfillment: "DELIVERY" | "PICKUP"
  paymentMethod: CheckoutPaymentMethod | null
  orderStatus: string
  outOfZone: boolean
  addressVerificationStatus: string
  customerName: string
  phone: string
  address: string | null
  comment: string | null
  scheduledFor: string | null
  subtotal: string
  discountAmount: string
  deliveryFee: string
  total: string
  items: Array<{
    productId: string | null
    name: string
    imageUrl: string | null
    imageAlt: string
    quantity: number
    unitPrice: string
    lineTotal: string
  }>
}

type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }
type LocalOrderView = Omit<OrderDetailsData, "addressVerificationStatus" | "customerName" | "phone" | "address" | "comment" | "subtotal" | "discountAmount" | "deliveryFee" | "items"> & {
  addressVerificationStatus: string
  customerName: string
  phone: string
  address: string | null
  comment: string | null
  subtotal: string | null
  discountAmount: string | null
  deliveryFee: string | null
  items: OrderDetailsData["items"]
}

const historyStorageKey = "nami-order-history-v1"

const productsFetcher = async (url: string): Promise<ProductResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error("Не удалось проверить блюда для повтора заказа")
  return response.json() as Promise<ProductResponse>
}

function readLocalOrder(orderNumber: string): HistoryOrder | null {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(historyStorageKey) ?? "[]")
    if (!Array.isArray(value)) return null

    const record = value.find((item) => item && typeof item === "object" && "orderNumber" in item && item.orderNumber === orderNumber)
    if (!record || typeof record !== "object" || !("items" in record) || !Array.isArray(record.items)) return null
    if (!("fulfillment" in record) || (record.fulfillment !== "DELIVERY" && record.fulfillment !== "PICKUP")) return null

    return record as HistoryOrder
  } catch {
    return null
  }
}

function toLocalOrderView(order: HistoryOrder): LocalOrderView {
  return {
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    fulfillment: order.fulfillment,
    paymentMethod: order.paymentMethod ?? null,
    orderStatus: order.orderStatus ?? "",
    outOfZone: order.outOfZone === true,
    addressVerificationStatus: "NOT_AVAILABLE",
    customerName: "",
    phone: "",
    address: null,
    comment: null,
    scheduledFor: order.scheduledFor ?? null,
    subtotal: null,
    discountAmount: null,
    deliveryFee: null,
    total: order.total,
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      imageUrl: item.imageUrl || null,
      imageAlt: item.imageAlt || item.name,
      quantity: item.quantity,
      unitPrice: item.price,
      lineTotal: (Number(item.price) * item.quantity).toFixed(2),
    })),
  }
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1 text-sm leading-relaxed"><dt className="text-muted-foreground">{label}</dt><dd className="max-w-full text-right font-medium">{children}</dd></div>
}

export function OrderDetailsView({ orderNumber, order, payment, timeZone, restaurantAddress, customerDataPluginEnabled }: {
  orderNumber: string
  order: OrderDetailsData | null
  payment: PublicPaymentSettings
  timeZone: string
  restaurantAddress: string
  customerDataPluginEnabled: boolean
}) {
  const router = useRouter()
  const { replaceItems, openCart } = useCart()
  const [localState, setLocalState] = useState<{ orderNumber: string; order: HistoryOrder | null } | null>(null)

  useEffect(() => {
    setLocalState({ orderNumber, order: readLocalOrder(orderNumber) })
  }, [orderNumber])

  const localOrder = localState?.orderNumber === orderNumber ? localState.order : null
  const viewOrder = useMemo(() => order ?? (localOrder ? toLocalOrderView(localOrder) : null), [order, localOrder])
  const isServerAuthorized = Boolean(order)
  const productIds = useMemo(() => [...new Set((viewOrder?.items ?? []).map((item) => item.productId).filter((id): id is string => Boolean(id)))], [viewOrder])
  const productsKey = productIds.length ? `/api/products?ids=${encodeURIComponent(productIds.join(","))}` : null
  const { data: productsData } = useSWR<ProductResponse>(productsKey, productsFetcher)

  const repeatOrder = () => {
    if (!viewOrder) return
    const currentProducts = new Map((productsData?.products ?? []).map((product) => [product.id, product]))
    const hasProductCheck = productsData?.databaseReady === true
    const nextItems: CartLine[] = viewOrder.items.flatMap((item) => {
      if (!item.productId) return []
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

      if (!hasProductCheck) return [{
        productId: item.productId,
        name: item.name,
        slug: "",
        imageUrl: item.imageUrl ?? "",
        imageAlt: item.imageAlt || item.name,
        price: item.unitPrice,
        quantity: item.quantity,
      }]
      return []
    })

    if (!nextItems.length) {
      toast.error("Блюда из этого заказа больше недоступны")
      return
    }
    if (nextItems.length < viewOrder.items.length) toast.warning("Часть блюд больше не доступна и не добавлена")
    if (!hasProductCheck) toast.warning("Актуальность блюд не удалось проверить. Проверьте корзину перед оформлением.")
    replaceItems(nextItems)
    if (customerDataPluginEnabled) router.push("/checkout")
    else openCart()
  }

  if (!viewOrder && localState?.orderNumber !== orderNumber) {
    return <div role="status" className="flex min-h-64 items-center justify-center gap-3 text-sm text-muted-foreground"><LoaderCircle className="animate-spin" aria-hidden="true" />Загружаем заказ…</div>
  }

  if (!viewOrder) {
    return (
      <section className="mx-auto max-w-3xl rounded-3xl border border-dashed border-border px-6 py-14 text-center">
        <h1 className="font-display text-3xl">Подробности недоступны</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Заказ не найден в сохранённой истории этого устройства, либо для него нет подтверждённого доступа.</p>
        <Link href="/history" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-6" })}><ArrowLeft data-icon="inline-start" aria-hidden="true" />Вернуться к истории</Link>
      </section>
    )
  }

  const isPickup = viewOrder.fulfillment === "PICKUP"
  const configuredPickupAddress = restaurantAddress.trim()
  const pickupAddress = viewOrder.address?.trim() || configuredPickupAddress
  const pickupAddressIsCurrent = isPickup && !viewOrder.address?.trim() && Boolean(pickupAddress)
  const statusVariant = viewOrder.orderStatus === "CANCELLED"
    ? "destructive"
    : viewOrder.orderStatus === "DELIVERED" || viewOrder.orderStatus === "READY_FOR_PICKUP"
      ? "secondary"
      : "outline"
  const canShowPaymentInstructions = payment.enabled
    && viewOrder.paymentMethod === "TRANSFER"
    && hasPaymentInstructionContent(payment)
  const canRepeat = Boolean(viewOrder.items.some((item) => item.productId))

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <Link href="/history" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground">
        <ArrowLeft aria-hidden="true" />История заказов
      </Link>
      <header className="mb-7 mt-6 flex flex-col gap-5 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">Заказ</p>
          <h1 className="mt-1 break-words font-display text-3xl font-medium tracking-[-0.04em] sm:text-4xl">{viewOrder.orderNumber}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Создан {formatDateTime(viewOrder.createdAt, timeZone)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={statusVariant}>{getOrderStatusLabel(viewOrder.orderStatus)}</Badge>
          <Badge variant="outline">{isPickup ? <Store data-icon="inline-start" aria-hidden="true" /> : <Truck data-icon="inline-start" aria-hidden="true" />}{isPickup ? "Самовывоз" : "Доставка"}</Badge>
          <Badge variant="outline">{viewOrder.paymentMethod === "CASH" ? <Banknote data-icon="inline-start" aria-hidden="true" /> : viewOrder.paymentMethod === "TRANSFER" ? <CreditCard data-icon="inline-start" aria-hidden="true" /> : null}{viewOrder.paymentMethod === "CASH" ? "Наличные" : viewOrder.paymentMethod === "TRANSFER" ? "Перевод" : "Не указан"}</Badge>
        </div>
      </header>

      {!isServerAuthorized && (
        <Alert className="mb-6">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Сохранена локальная сводка</AlertTitle>
          <AlertDescription>Полные данные заказа защищены подтверждением на сервере. На этом устройстве доступна только информация, сохранённая в истории браузера.</AlertDescription>
        </Alert>
      )}

      {isServerAuthorized && !isPickup && viewOrder.addressVerificationStatus === "MANUAL_REVIEW" && !viewOrder.outOfZone && (
        <Alert className="mb-6">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Адрес проверим вручную</AlertTitle>
          <AlertDescription>Заказ принят; сотрудник уточнит детали доставки перед подтверждением.</AlertDescription>
        </Alert>
      )}

      {!isPickup && viewOrder.outOfZone && (
        <CourierPickupNotice restaurantAddress={restaurantAddress} className="mb-6" />
      )}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col gap-5">
          <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
            <h2 className="font-display text-2xl">{isPickup ? "Получение в ресторане" : "Доставка"}</h2>
            <dl className="mt-5 flex flex-col gap-4">
              {isPickup ? (
                <DetailRow label={pickupAddressIsCurrent ? "Текущий адрес самовывоза" : "Адрес самовывоза"}>
                  {pickupAddress || "Адрес для этого заказа не сохранён."}
                </DetailRow>
              ) : (
                <DetailRow label="Адрес доставки">
                  {isServerAuthorized ? viewOrder.address || "Адрес для этого заказа не сохранён." : "Полный адрес не сохранён в локальной сводке."}
                </DetailRow>
              )}
              {viewOrder.scheduledFor && <DetailRow label={isPickup ? "Время получения" : "Время доставки"}>{formatDateTime(viewOrder.scheduledFor, timeZone)}</DetailRow>}
            </dl>
            {pickupAddressIsCurrent && <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Для этого старого заказа адрес на момент оформления не сохранялся; показан текущий адрес плагина самовывоза.</p>}
            {isPickup && configuredPickupAddress && (
              <a href={getTwoGisSearchUrl(configuredPickupAddress)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-5" })}>
                <MapPin data-icon="inline-start" aria-hidden="true" />Как добраться<ExternalLink data-icon="inline-end" aria-hidden="true" />
              </a>
            )}
          </section>

          {isServerAuthorized && (
            <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
              <h2 className="font-display text-2xl">Покупатель</h2>
              <dl className="mt-5 flex flex-col gap-4">
                {viewOrder.customerName && <DetailRow label="Имя">{viewOrder.customerName}</DetailRow>}
                {viewOrder.phone && <DetailRow label="Телефон"><a href={`tel:${viewOrder.phone}`} className="underline underline-offset-4">{viewOrder.phone}</a></DetailRow>}
                {viewOrder.comment && <DetailRow label="Комментарий к заказу / курьеру">{viewOrder.comment}</DetailRow>}
                {!viewOrder.customerName && !viewOrder.phone && !viewOrder.comment && <p className="text-sm text-muted-foreground">Дополнительные данные не сохранены.</p>}
              </dl>
            </section>
          )}

          <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><CalendarDays aria-hidden="true" /></span>
              <div><h2 className="font-display text-2xl">Состав заказа</h2><p className="text-sm text-muted-foreground">{viewOrder.items.length} {viewOrder.items.length === 1 ? "позиция" : "позиций"}</p></div>
            </div>
            <ul className="mt-5 divide-y divide-border/70">
              {viewOrder.items.map((item, index) => (
                <li key={`${viewOrder.orderNumber}-${item.productId ?? item.name}-${index}`} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  {item.imageUrl && <img src={item.imageUrl} alt={item.imageAlt || item.name} className="size-16 shrink-0 rounded-xl border border-border/70 object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-relaxed">{item.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{item.quantity} × {formatPrice(item.unitPrice)}</p>
                  </div>
                  <p className="shrink-0 text-right text-sm font-semibold tabular-nums">{formatPrice(item.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="flex flex-col gap-5">
          <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
            <h2 className="font-display text-2xl">Стоимость</h2>
            <dl className="mt-5 flex flex-col gap-4">
              {viewOrder.subtotal !== null && <DetailRow label="Товары">{formatPrice(viewOrder.subtotal)}</DetailRow>}
              {viewOrder.discountAmount && Number(viewOrder.discountAmount) > 0 && <DetailRow label={isPickup ? "Скидка при самовывозе" : "Скидка"}>−{formatPrice(viewOrder.discountAmount)}</DetailRow>}
              {!isPickup && <DetailRow label="Доставка">{viewOrder.outOfZone ? "Курьер оплачивается отдельно" : Number(viewOrder.deliveryFee ?? 0) > 0 ? formatPrice(viewOrder.deliveryFee ?? "0") : "Бесплатно"}</DetailRow>}
              <div className="flex items-center justify-between gap-4 border-t border-border/70 pt-4"><dt className="font-medium">Итого</dt><dd className="font-display text-2xl font-semibold tabular-nums">{formatPrice(viewOrder.total)}</dd></div>
            </dl>
          </section>

          {canShowPaymentInstructions && <PaymentInstructionDialog payment={payment} paymentMethod="TRANSFER" triggerLabel="Инструкция по оплате" />}

          <section className="flex flex-col gap-3 rounded-3xl border border-border/70 bg-card p-5 sm:p-6">
            <Button type="button" variant="secondary" disabled={!canRepeat} onClick={repeatOrder}>
              {canRepeat ? <RotateCcw data-icon="inline-start" aria-hidden="true" /> : <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />}
              Повторить заказ
            </Button>
            <Link href="/history" className={buttonVariants({ variant: "outline" })}><ArrowLeft data-icon="inline-start" aria-hidden="true" />Вернуться к истории</Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
