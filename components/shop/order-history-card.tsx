"use client"

import Link from "next/link"
import { AlertCircle, Banknote, CreditCard, MapPin, RotateCcw } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { PaymentInstructionDialog } from "@/components/shop/payment-instruction-dialog"
import { formatDateTime, formatPrice } from "@/lib/format"
import { hasPaymentInstructionContent, type CheckoutPaymentMethod } from "@/lib/payment-settings"
import { getOrderStatusLabel } from "@/lib/order-status"
import { getTwoGisSearchUrl } from "@/lib/map-links"
import type { PublicPaymentSettings } from "@/lib/storefront"

export type HistoryItem = {
  productId: string
  name: string
  imageUrl: string
  imageAlt: string
  quantity: number
  price: string
}

export type HistoryOrder = {
  orderNumber: string
  createdAt: string
  fulfillment: "DELIVERY" | "PICKUP"
  paymentMethod?: CheckoutPaymentMethod
  orderStatus?: string
  outOfZone?: boolean
  scheduledFor?: string | null
  total: string
  items: HistoryItem[]
}

export function OrderHistoryCard({ order, timeZone, payment, restaurantAddress, canRepeat, onRepeat }: {
  order: HistoryOrder
  timeZone: string
  payment: PublicPaymentSettings
  restaurantAddress: string
  canRepeat: boolean
  onRepeat: () => void
}) {
  const isPickup = order.fulfillment === "PICKUP"
  const canShowPaymentInstructions = payment.enabled
    && order.paymentMethod === "TRANSFER"
    && hasPaymentInstructionContent(payment)
  const statusVariant = order.orderStatus === "CANCELLED"
    ? "destructive"
    : order.orderStatus === "DELIVERED" || order.orderStatus === "READY_FOR_PICKUP"
      ? "secondary"
      : "outline"

  return (
    <article className="rounded-3xl border border-border/70 bg-card p-4 sm:p-5">
      <Link
        href={`/orders/${encodeURIComponent(order.orderNumber)}`}
        className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
        aria-label={`Подробности заказа ${order.orderNumber}`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">Заказ</p>
            <h2 className="mt-1 break-words font-display text-2xl font-medium tracking-[-0.03em]">{order.orderNumber}</h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed text-muted-foreground">
              <span>{formatDateTime(order.createdAt, timeZone)}</span>
              <span aria-hidden="true">·</span>
              <span>{isPickup ? "Самовывоз" : "Доставка"}</span>
              {order.scheduledFor && <span className="font-medium text-foreground">· Предзаказ на {formatDateTime(order.scheduledFor, timeZone)}</span>}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:items-end">
            <p className="font-display text-2xl font-semibold tabular-nums">{formatPrice(order.total)}</p>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <Badge variant={statusVariant}>{getOrderStatusLabel(order.orderStatus ?? "")}</Badge>
              <Badge variant="outline">
                {order.paymentMethod === "CASH" ? <Banknote data-icon="inline-start" aria-hidden="true" /> : order.paymentMethod === "TRANSFER" ? <CreditCard data-icon="inline-start" aria-hidden="true" /> : null}
                {order.paymentMethod === "CASH" ? "Наличные" : order.paymentMethod === "TRANSFER" ? "Перевод" : "Не указан"}
              </Badge>
            </div>
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-border/70 pt-4 text-sm leading-relaxed text-muted-foreground">
          {order.items.map((item, index) => <li key={`${order.orderNumber}-${item.productId}-${index}`}>{item.name} × {item.quantity}</li>)}
        </ul>
        {order.outOfZone && !isPickup && (
          <Alert className="mt-4 border-store-accent/50 bg-store-accent/10 text-foreground">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Доставка вне зоны обслуживания</AlertTitle>
            <AlertDescription>Ваш адрес находится за пределами нашей зоны доставки. Для получения заказа вам необходимо самостоятельно заказать курьера на указанный адрес.</AlertDescription>
          </Alert>
        )}
      </Link>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-border/70 pt-4">
        <Link href={`/orders/${encodeURIComponent(order.orderNumber)}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>Подробнее</Link>
        {isPickup && restaurantAddress.trim() && (
          <a href={getTwoGisSearchUrl(restaurantAddress)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <MapPin data-icon="inline-start" aria-hidden="true" />Как добраться
          </a>
        )}
        {canShowPaymentInstructions && <PaymentInstructionDialog payment={payment} paymentMethod="TRANSFER" triggerLabel="Инструкция по оплате" />}
        <Button type="button" size="sm" variant="outline" disabled={!canRepeat} onClick={onRepeat}>
          <RotateCcw data-icon="inline-start" aria-hidden="true" />Повторить заказ
        </Button>
      </div>
    </article>
  )
}
