import { AcceptOrderButton } from "@/components/admin/order-alerts"
import { OrderAlertSettings } from "@/components/admin/order-alert-settings"
import { retryDelivery } from "@/app/admin/notification-actions"
// Ссылки между страницами
import Link from "next/link"
// Типы Prisma для безопасных запросов
import { Prisma } from "@prisma/client"
// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
// Бейдж
import { Badge } from "@/components/ui/badge"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Серверные действия: удаление заказа и повтор отправки в Telegram
import { deleteOrderAction, retryTelegramAction } from "@/app/admin/actions"
// Форматирование даты и цены
import { formatDateTime, formatPrice } from "@/lib/format"
// Настройки магазина (нужен часовой пояс)
import { getStoreContext } from "@/lib/storefront"
import { getAdminPath } from "@/lib/admin-path"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Параметры адреса: поиск, фильтры, страница и сообщения
type SearchParams = Promise<{ q?: string; fulfillment?: string; notification?: string; page?: string; error?: string; saved?: string; deleted?: string }>
// Загружаем заказы сразу с позициями, отсортированными по названию
const orderInclude = { deliveries: true, items: { orderBy: { productName: "asc" as const } } }
// Тип заказа вместе с его позициями
type AdminOrderWithItems = Prisma.OrderGetPayload<{ include: typeof orderInclude }>

// Страница списка заказов в админке
export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  // Настройки магазина
  const [{ settings }, adminPath] = await Promise.all([getStoreContext(), getAdminPath()])
  // Поисковый запрос, не длиннее 100 символов
  const query = params.q?.trim().slice(0, 100) ?? ""
  // Фильтр по способу получения (только допустимые значения)
  const fulfillment = params.fulfillment === "DELIVERY" || params.fulfillment === "PICKUP" ? params.fulfillment : undefined
  // Фильтр по статусу Telegram
  const notification = params.notification === "failed" || params.notification === "sent" ? params.notification : undefined
  // Номер страницы (минимум 1)
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  // Собираем условия фильтрации
  const filters: Prisma.OrderWhereInput[] = []
  if (fulfillment) filters.push({ fulfillment })
  // «Не отправлены»: ошибка, неизвестный статус или повтор после неудачной попытки
  if (notification === "failed") filters.push({ OR: [{ deliveries: { some: { OR: [{ status: { in: ["failed", "unknown"] } }, { status: "pending", attempts: { gt: 0 } }] } } }, { deliveries: { none: {} }, telegramError: { not: null } }] })
  // «Отправлены»: есть время отправки и нет ошибки
  if (notification === "sent") filters.push({ OR: [{ deliveries: { some: {}, every: { status: "sent" } } }, { deliveries: { none: {} }, telegramSentAt: { not: null }, telegramError: null }] })
  // Итоговое условие запроса
  const where: Prisma.OrderWhereInput = filters.length ? { AND: filters } : {}
  // Заказы страницы и общее количество
  let orders: AdminOrderWithItems[] = []
  let count = 0

  if (query) {
    // Поиск без учёта регистра на стороне приложения (SQLite плохо ищет по-русски)
    const candidates = await prisma.order.findMany({
      where,
      select: { id: true, orderNumber: true, customerName: true, phone: true },
      orderBy: { createdAt: "desc" },
    })
    // Запрос в нижнем регистре
    const searchTerm = query.toLocaleLowerCase("ru-RU")
    // Идентификаторы заказов, где номер, имя или телефон содержат запрос
    const matchingIds = candidates
      .filter((order) => `${order.orderNumber} ${order.customerName} ${order.phone}`.toLocaleLowerCase("ru-RU").includes(searchTerm))
      .map((order) => order.id)
    count = matchingIds.length
    // Берём идентификаторы только текущей страницы (по 20)
    const pageIds = matchingIds.slice((page - 1) * 20, page * 20)

    // Загружаем полные данные этих заказов
    if (pageIds.length) {
      orders = await prisma.order.findMany({
        where: { id: { in: pageIds } },
        include: orderInclude,
        orderBy: { createdAt: "desc" },
      })
    }
  } else {
    // Без поиска: запрашиваем страницу и общее число одновременно
    const result = await Promise.all([
      prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20 }),
      prisma.order.count({ where }),
    ])
    orders = result[0]
    count = result[1]
  }
  // Число страниц
  const pageCount = Math.max(1, Math.ceil(count / 20))
  // Параметры для ссылок листания
  const queryString = new URLSearchParams()
  if (query) queryString.set("q", query)
  if (fulfillment) queryString.set("fulfillment", fulfillment)
  if (notification) queryString.set("notification", notification)

  return (
    <div>
      {/* Заголовок страницы */}
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ОПЕРАЦИИ</p>
          <h1 className="font-display mt-2 text-4xl tracking-tight">Заказы</h1>
          <p className="mt-2 text-sm text-muted-foreground">Новые заказы, контактные данные и статус уведомлений.</p>
        </div>
        <OrderAlertSettings />
      </header>
      {/* Уведомления подключены в общей оболочке админки. */}
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      {/* Форма поиска и фильтров */}
      <form action={`${adminPath}/orders`} role="search" className="mb-6 grid gap-2 rounded-2xl border border-border/70 bg-card p-4 sm:grid-cols-[1fr_180px_180px_auto]">
        <label htmlFor="order-search" className="sr-only">Найти заказ</label><Input id="order-search" name="q" defaultValue={query} placeholder="Номер, имя или телефон" />
        {/* Фильтр по способу получения */}
        <select name="fulfillment" defaultValue={fulfillment ?? ""} aria-label="Способ получения" className="h-10 rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все способы</option><option value="DELIVERY">Доставка</option><option value="PICKUP">Самовывоз</option></select>
        {/* Фильтр по статусу Telegram */}
        <select name="notification" defaultValue={notification ?? ""} aria-label="Статус уведомлений" className="h-10 rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все уведомления</option><option value="failed">Не отправлены</option><option value="sent">Отправлены</option></select>
        <Button type="submit" className="rounded-full">Применить</Button>
      </form>
      {/* Сколько заказов найдено */}
      <p className="mb-4 text-xs text-muted-foreground">Найдено заказов: {count}</p>
      <div className="space-y-3">
        {/* Каждый заказ — раскрывающаяся карточка */}
        {orders.map((order) => <details key={order.id} className="group rounded-3xl border border-border/70 bg-card p-4 sm:p-5">
          {/* Заголовок карточки: номер, время, клиент, бейджи и сумма */}
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3"><div><span className="font-semibold">{order.orderNumber}</span><span className="ml-2 text-[11px] text-muted-foreground">{formatDateTime(order.createdAt, settings.timeZone)}</span><p className="mt-1 text-xs text-muted-foreground">{order.customerName} · {order.phone}</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant={order.fulfillment === "DELIVERY" ? "secondary" : "outline"}>{order.fulfillment === "DELIVERY" ? "Доставка" : "Самовывоз"}</Badge>{order.fulfillment === "DELIVERY" && order.addressVerificationStatus === "MANUAL_REVIEW" && <Badge variant="outline" className="border-accent text-foreground">Адрес вручную</Badge>}{order.scheduledFor && <Badge variant="outline">Предзаказ</Badge>}<Badge variant="outline">{order.deliveries.length ? `Отправлено: ${order.deliveries.filter(job => job.status === "sent").length}/${order.deliveries.length}` : order.telegramSentAt ? "Telegram отправлен" : order.telegramError ? "Ошибка Telegram" : "Без отправки"}</Badge><strong className="min-w-24 text-right text-sm">{formatPrice(order.total.toString())}</strong><AcceptOrderButton id={order.id} /></div></summary>
          {/* Раскрытая часть: слева состав, справа контакты и действия */}
          <div className="mt-5 grid gap-5 border-t border-border/70 pt-5 lg:grid-cols-[1fr_280px]">
            {/* Состав заказа и итоги */}
            <div><h3 className="mb-3 text-xs font-semibold">Состав заказа</h3><div className="space-y-2">{order.items.map((item) => <div key={item.id} className="flex justify-between gap-4 text-xs"><span>{item.productName} × {item.quantity}</span><span className="whitespace-nowrap">{formatPrice(item.lineTotal.toString())}</span></div>)}</div><div className="mt-4 border-t border-border/70 pt-3 text-xs"><p>Товары: {formatPrice(order.subtotal.toString())}</p>{Number(order.discountAmount.toString()) > 0 && <p className="mt-1">Скидка при самовывозе: −{formatPrice(order.discountAmount.toString())}</p>}{order.fulfillment === "DELIVERY" && <p className="mt-1">Доставка: {formatPrice(order.deliveryFee.toString())}{order.outOfZone && <span className="ml-2 text-foreground">Вне зоны ({order.distanceKm?.toString()} км)</span>}</p>}<p className="mt-2 font-semibold">Итого: {formatPrice(order.total.toString())} · {order.paymentMethod === "TRANSFER" ? "Перевод" : "Наличные"}</p></div></div>
            {/* Контакты клиента, ошибка Telegram и кнопки действий */}
            <div className="space-y-3 rounded-2xl bg-secondary/20 p-4 text-xs"><p><span className="text-muted-foreground">Телефон: </span><a href={`tel:${order.phone}`} className="font-medium underline">{order.phone}</a></p>{order.address && <p><span className="text-muted-foreground">Адрес: </span>{order.address}</p>}{order.scheduledFor && <p><span className="text-muted-foreground">Предзаказ на: </span>{formatDateTime(order.scheduledFor, settings.timeZone)}</p>}{order.comment && <p><span className="text-muted-foreground">Комментарий: </span>{order.comment}</p>}{order.telegramError && <p role="status" className="text-destructive">{order.telegramError}</p>}
              {/* Повторить отправку в Telegram (если не ушло) и удалить заказ */}
              {order.deliveries.map(job => <div className="flex flex-wrap items-center gap-2" key={job.id}>
                <span>{job.channel} · {job.label} · {({ pending: "Ожидает", sending: "Отправляется", sent: "Доставлено", unknown: "Результат неизвестен — проверьте чат", failed: "Ошибка" } as Record<string, string>)[job.status]}</span>
                {job.error && <span className="text-muted-foreground">{job.error}</span>}
                {(["unknown", "failed"].includes(job.status) || (job.status === "pending" && job.attempts > 0)) && <form action={retryDelivery}><input type="hidden" name="id" value={job.id} /><Button variant="outline" size="sm">Повторить отправку</Button></form>}
              </div>)}
              <div className="flex flex-wrap gap-2">{(!order.deliveries.length && order.telegramError) && <form action={retryTelegramAction}><input type="hidden" name="id" value={order.id} /><Button type="submit" size="sm" variant="outline" className="rounded-full text-[10px]">Повторить Telegram</Button></form>}<form action={deleteOrderAction}><input type="hidden" name="id" value={order.id} /><Button type="submit" size="sm" variant="ghost" className="rounded-full text-[10px] text-destructive hover:text-destructive">Удалить</Button></form></div>
            </div>
          </div>
        </details>)}
        {/* Пустое состояние */}
        {!orders.length && <p className="rounded-3xl border border-dashed border-border px-6 py-14 text-center text-sm text-muted-foreground">Заказы по этим условиям не найдены.</p>}
      </div>
      {/* Листание страниц показывается, если страниц больше одной */}
      {pageCount > 1 && <nav aria-label="Страницы заказов" className="mt-8 flex justify-center gap-3 text-xs"><Link aria-disabled={page === 1} className="rounded-full border border-border px-4 py-2 aria-disabled:pointer-events-none aria-disabled:opacity-50" href={`${adminPath}/orders?${queryString.toString()}&page=${page - 1}`}>Назад</Link><span className="py-2 text-muted-foreground">{page} / {pageCount}</span><Link aria-disabled={page === pageCount} className="rounded-full border border-border px-4 py-2 aria-disabled:pointer-events-none aria-disabled:opacity-50" href={`${adminPath}/orders?${queryString.toString()}&page=${page + 1}`}>Дальше</Link></nav>}
    </div>
  )
}
