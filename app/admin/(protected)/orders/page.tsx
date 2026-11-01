import Link from "next/link"
import { Prisma } from "@prisma/client"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { prisma } from "@/lib/db"
import { deleteOrderAction, retryTelegramAction } from "@/app/admin/actions"
import { formatDateTime, formatPrice } from "@/lib/format"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"
type SearchParams = Promise<{ q?: string; fulfillment?: string; notification?: string; page?: string; error?: string; saved?: string; deleted?: string }>
const orderInclude = { items: { orderBy: { productName: "asc" as const } } }
type AdminOrderWithItems = Prisma.OrderGetPayload<{ include: typeof orderInclude }>

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const { settings } = await getStoreContext()
  const query = params.q?.trim().slice(0, 100) ?? ""
  const fulfillment = params.fulfillment === "DELIVERY" || params.fulfillment === "PICKUP" ? params.fulfillment : undefined
  const notification = params.notification === "failed" || params.notification === "sent" ? params.notification : undefined
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  const filters: Prisma.OrderWhereInput[] = []
  if (fulfillment) filters.push({ fulfillment })
  if (notification === "failed") filters.push({ OR: [{ telegramSentAt: null }, { telegramError: { not: null } }] })
  if (notification === "sent") filters.push({ telegramSentAt: { not: null }, telegramError: null })
  const where: Prisma.OrderWhereInput = filters.length ? { AND: filters } : {}
  let orders: AdminOrderWithItems[] = []
  let count = 0

  if (query) {
    const candidates = await prisma.order.findMany({
      where,
      select: { id: true, orderNumber: true, customerName: true, phone: true },
      orderBy: { createdAt: "desc" },
    })
    const searchTerm = query.toLocaleLowerCase("ru-RU")
    const matchingIds = candidates
      .filter((order) => `${order.orderNumber} ${order.customerName} ${order.phone}`.toLocaleLowerCase("ru-RU").includes(searchTerm))
      .map((order) => order.id)
    count = matchingIds.length
    const pageIds = matchingIds.slice((page - 1) * 20, page * 20)

    if (pageIds.length) {
      orders = await prisma.order.findMany({
        where: { id: { in: pageIds } },
        include: orderInclude,
        orderBy: { createdAt: "desc" },
      })
    }
  } else {
    const result = await Promise.all([
      prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20 }),
      prisma.order.count({ where }),
    ])
    orders = result[0]
    count = result[1]
  }
  const pageCount = Math.max(1, Math.ceil(count / 20))
  const queryString = new URLSearchParams()
  if (query) queryString.set("q", query)
  if (fulfillment) queryString.set("fulfillment", fulfillment)
  if (notification) queryString.set("notification", notification)

  return (
    <div>
      <header className="mb-7"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ОПЕРАЦИИ</p><h1 className="font-display mt-2 text-4xl tracking-tight">Заказы</h1><p className="mt-2 text-sm text-muted-foreground">Новые заказы, контактные данные и статус Telegram-уведомлений.</p></header>
      <AdminFeedback searchParams={params} />
      <form action="/admin/orders" role="search" className="mb-6 grid gap-2 rounded-2xl border border-border/70 bg-card p-4 sm:grid-cols-[1fr_180px_180px_auto]">
        <label htmlFor="order-search" className="sr-only">Найти заказ</label><Input id="order-search" name="q" defaultValue={query} placeholder="Номер, имя или телефон" />
        <select name="fulfillment" defaultValue={fulfillment ?? ""} aria-label="Способ получения" className="h-10 rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все способы</option><option value="DELIVERY">Доставка</option><option value="PICKUP">Самовывоз</option></select>
        <select name="notification" defaultValue={notification ?? ""} aria-label="Статус Telegram" className="h-10 rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все уведомления</option><option value="failed">Не отправлены</option><option value="sent">Отправлены</option></select>
        <Button type="submit" className="rounded-full">Применить</Button>
      </form>
      <p className="mb-4 text-xs text-muted-foreground">Найдено заказов: {count}</p>
      <div className="space-y-3">
        {orders.map((order) => <details key={order.id} className="group rounded-3xl border border-border/70 bg-card p-4 sm:p-5"><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3"><div><span className="font-semibold">{order.orderNumber}</span><span className="ml-2 text-[11px] text-muted-foreground">{formatDateTime(order.createdAt, settings.timeZone)}</span><p className="mt-1 text-xs text-muted-foreground">{order.customerName} · {order.phone}</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant={order.fulfillment === "DELIVERY" ? "secondary" : "outline"}>{order.fulfillment === "DELIVERY" ? "Доставка" : "Самовывоз"}</Badge>{order.fulfillment === "DELIVERY" && order.addressVerificationStatus === "MANUAL_REVIEW" && <Badge variant="outline" className="border-accent text-foreground">Адрес вручную</Badge>}<Badge variant={order.telegramSentAt && !order.telegramError ? "secondary" : "outline"}>{order.telegramSentAt && !order.telegramError ? "Telegram отправлен" : "Telegram не отправлен"}</Badge><strong className="min-w-24 text-right text-sm">{formatPrice(order.total.toString())}</strong></div></summary>
          <div className="mt-5 grid gap-5 border-t border-border/70 pt-5 lg:grid-cols-[1fr_280px]">
            <div><h3 className="mb-3 text-xs font-semibold">Состав заказа</h3><div className="space-y-2">{order.items.map((item) => <div key={item.id} className="flex justify-between gap-4 text-xs"><span>{item.productName} × {item.quantity}</span><span className="whitespace-nowrap">{formatPrice(item.lineTotal.toString())}</span></div>)}</div><div className="mt-4 border-t border-border/70 pt-3 text-xs"><p>Товары: {formatPrice(order.subtotal.toString())}</p>{order.fulfillment === "DELIVERY" && <p className="mt-1">Доставка: {formatPrice(order.deliveryFee.toString())}{order.outOfZone && <span className="ml-2 text-foreground">Вне зоны ({order.distanceKm?.toString()} км)</span>}</p>}<p className="mt-2 font-semibold">Итого: {formatPrice(order.total.toString())} · {order.paymentMethod === "TRANSFER" ? "Перевод" : "Наличные"}</p></div></div>
            <div className="space-y-3 rounded-2xl bg-secondary/20 p-4 text-xs"><p><span className="text-muted-foreground">Телефон: </span><a href={`tel:${order.phone}`} className="font-medium underline">{order.phone}</a></p>{order.address && <p><span className="text-muted-foreground">Адрес: </span>{order.address}</p>}{order.comment && <p><span className="text-muted-foreground">Комментарий: </span>{order.comment}</p>}{order.telegramError && <p role="status" className="text-destructive">{order.telegramError}</p>}
              <div className="flex flex-wrap gap-2">{(!order.telegramSentAt || order.telegramError) && <form action={retryTelegramAction}><input type="hidden" name="id" value={order.id} /><Button type="submit" size="sm" variant="outline" className="rounded-full text-[10px]">Повторить Telegram</Button></form>}<form action={deleteOrderAction}><input type="hidden" name="id" value={order.id} /><Button type="submit" size="sm" variant="ghost" className="rounded-full text-[10px] text-destructive hover:text-destructive">Удалить</Button></form></div>
            </div>
          </div>
        </details>)}
        {!orders.length && <p className="rounded-3xl border border-dashed border-border px-6 py-14 text-center text-sm text-muted-foreground">Заказы по этим условиям не найдены.</p>}
      </div>
      {pageCount > 1 && <nav aria-label="Страницы заказов" className="mt-8 flex justify-center gap-3 text-xs"><Link aria-disabled={page === 1} className="rounded-full border border-border px-4 py-2 aria-disabled:pointer-events-none aria-disabled:opacity-50" href={`/admin/orders?${queryString.toString()}&page=${page - 1}`}>Назад</Link><span className="py-2 text-muted-foreground">{page} / {pageCount}</span><Link aria-disabled={page === pageCount} className="rounded-full border border-border px-4 py-2 aria-disabled:pointer-events-none aria-disabled:opacity-50" href={`/admin/orders?${queryString.toString()}&page=${page + 1}`}>Дальше</Link></nav>}
    </div>
  )
}
