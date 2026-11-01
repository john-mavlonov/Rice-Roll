import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Check, MapPin, Store } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DatabaseNotice } from "@/components/shop/database-notice"
import { prisma, isDatabaseConfigured } from "@/lib/db"
import { formatDateTime, formatPrice } from "@/lib/format"
import { getStoreContext } from "@/lib/storefront"

export const metadata: Metadata = { title: "Заказ оформлен" }
export const dynamic = "force-dynamic"

type RouteParams = Promise<{ orderNumber: string }>

export default async function OrderSuccessPage({ params }: { params: RouteParams }) {
  const { orderNumber } = await params
  if (!isDatabaseConfigured()) return <div className="mx-auto max-w-3xl px-4 py-12"><DatabaseNotice /></div>

  let order
  let payment
  try {
    ;[order, payment] = await Promise.all([
      prisma.order.findUnique({ where: { orderNumber }, select: { orderNumber: true, fulfillment: true, paymentMethod: true, total: true, outOfZone: true, addressVerificationStatus: true, createdAt: true } }),
      prisma.paymentSettings.findUnique({ where: { id: "default" } }),
    ])
  } catch {
    return <div className="mx-auto max-w-3xl px-4 py-12"><DatabaseNotice /></div>
  }
  if (!order) notFound()
  const { settings } = await getStoreContext()

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      <section className="overflow-hidden rounded-[2rem] border border-border/70 bg-card">
        <div className="bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-12">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-foreground/15"><Check aria-hidden="true" /></span>
          <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.2em] opacity-75">ЗАКАЗ ПРИНЯТ</p>
          <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">Спасибо, мы уже готовим</h1>
          <p className="mt-4 text-sm opacity-80">Номер заказа <span className="font-semibold">{order.orderNumber}</span></p>
        </div>
        <div className="space-y-5 p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-secondary/20 p-4"><div className="flex items-center gap-3">{order.fulfillment === "PICKUP" ? <Store aria-hidden="true" /> : <MapPin aria-hidden="true" />}<span className="text-sm font-medium">{order.fulfillment === "PICKUP" ? "Самовывоз" : "Доставка"}</span></div><div className="text-right"><p className="text-xs text-foreground">К оплате</p><p className="font-display text-2xl font-semibold tabular-nums">{formatPrice(order.total.toString())}</p></div></div>
          {order.outOfZone && <div className="rounded-2xl border border-store-accent/40 bg-store-accent/10 p-4 text-sm leading-6">Адрес оказался за пределами обычной зоны. Менеджер свяжется с вами и подтвердит возможность доставки.</div>}
          {order.fulfillment === "DELIVERY" && order.addressVerificationStatus === "MANUAL_REVIEW" && <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm leading-6">Не удалось проверить адрес автоматически. Заказ принят; менеджер уточнит детали доставки перед подтверждением.</div>}
          {order.paymentMethod === "TRANSFER" ? (
            <div className="rounded-2xl border border-border p-5">
              <h2 className="font-display text-xl">Оплата переводом</h2>
              {payment?.transferDetails ? <div className="mt-3 space-y-2 text-sm"><p><span className="text-muted-foreground">Банк: </span>{payment.bankName || "—"}</p><p><span className="text-muted-foreground">Получатель: </span>{payment.recipientName || "—"}</p><p className="font-semibold">{payment.transferDetails}</p>{payment.instructions && <p className="whitespace-pre-line text-xs leading-5 text-muted-foreground">{payment.instructions}</p>}{payment.qrCodeImage && <img src={payment.qrCodeImage} alt="QR-код для оплаты" className="mt-4 size-48 rounded-2xl border border-border object-contain" />}</div> : <p className="mt-2 text-sm leading-6 text-muted-foreground">Реквизиты ещё не настроены. Мы свяжемся с вами для подтверждения оплаты.</p>}
            </div>
          ) : <p className="rounded-2xl bg-secondary/20 p-4 text-sm">Оплата наличными при получении заказа.</p>}
          <p className="text-xs text-muted-foreground">Создан: {formatDateTime(order.createdAt, settings.timeZone)}</p>
          <div className="flex flex-wrap gap-3 pt-1"><Button nativeButton={false} render={<Link href="/catalog" />} className="rounded-full">Вернуться в меню</Button><Button nativeButton={false} render={<Link href="/history" />} variant="outline" className="rounded-full">История заказов</Button></div>
        </div>
      </section>
    </div>
  )
}
