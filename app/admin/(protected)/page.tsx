// Ссылки между страницами
import Link from "next/link"
// Иконки интерфейса
import { ArrowRight, BellRing, ClipboardList, Package, Tags } from "lucide-react"
// Компонент-метка
import { Badge } from "@/components/ui/badge"
// Компонент-кнопка
import { Button } from "@/components/ui/button"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Форматирование даты и цены
import { formatDateTime, formatPrice } from "@/lib/format"
// Загрузка настроек магазина
import { getStoreContext } from "@/lib/storefront"
// Настраиваемый путь панели
import { getAdminPath } from "@/lib/admin-path"

// Страница всегда строится заново, чтобы цифры были свежими
export const dynamic = "force-dynamic"

// Главная страница админки (дашборд)
export default async function AdminDashboardPage() {
  // Настройки магазина (нужен часовой пояс) и путь панели
  const [{ settings }, adminPath] = await Promise.all([getStoreContext(), getAdminPath()])
  // Начало сегодняшнего дня
  const start = new Date()
  // Обнуляем время до 00:00
  start.setHours(0, 0, 0, 0)
  // Параллельно считаем все показатели
  const [todayOrders, activeProducts, categories, failedNotifications, recentOrders, revenue] = await Promise.all([
    // Заказы за сегодня
    prisma.order.count({ where: { createdAt: { gte: start } } }),
    // Товары в продаже
    prisma.product.count({ where: { status: "ACTIVE" } }),
    // Количество категорий
    prisma.category.count(),
    // Заказы, о которых не ушло уведомление в Telegram
    prisma.order.count({ where: { OR: [{ deliveries: { some: { status: { in: ["failed", "unknown"] } } } }, { deliveries: { none: {} }, telegramError: { not: null } }] } }),
    // Шесть последних заказов
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { id: true, orderNumber: true, customerName: true, total: true, fulfillment: true, createdAt: true, telegramSentAt: true, deliveries: { select: { status: true } } } }),
    // Выручка за сегодня
    prisma.order.aggregate({ where: { createdAt: { gte: start } }, _sum: { total: true } }),
  ])

  // Карточки показателей
  const stats = [
    { label: "Заказы сегодня", value: String(todayOrders), icon: ClipboardList, detail: "Новые заказы" },
    { label: "Выручка за день", value: formatPrice(revenue._sum.total?.toString() ?? "0"), icon: BellRing, detail: "По созданным заказам" },
    { label: "Товары в меню", value: String(activeProducts), icon: Package, detail: "Активные позиции" },
    { label: "Категории", value: String(categories), icon: Tags, detail: "Всего категорий" },
  ]

  return (
    <div>
      {/* Шапка страницы: заголовок и кнопка перехода к заказам */}
      <header className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ПАНЕЛЬ {settings.name}</p><h1 className="font-display mt-2 text-4xl tracking-[-0.04em] sm:text-5xl">Добрый день</h1><p className="mt-2 text-sm text-muted-foreground">Коротко о том, что происходит в магазине.</p></div>
        <Button nativeButton={false} render={<Link href={`${adminPath}/orders`} />} className="w-fit rounded-full">Открыть заказы<ArrowRight data-icon="inline-end" aria-hidden="true" /></Button>
      </header>

      {/* Сетка карточек показателей: 1, 2 или 4 колонки в зависимости от ширины */}
      <section aria-label="Показатели магазина" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, detail }) => <article key={label} className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6"><div className="flex items-center justify-between"><p className="text-xs text-muted-foreground">{label}</p><span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><Icon aria-hidden="true" /></span></div><p className="mt-5 font-display text-3xl tracking-tight">{value}</p><p className="mt-1 text-[10px] text-muted-foreground">{detail}</p></article>)}
      </section>

      {/* Предупреждение, если есть неотправленные уведомления в Telegram */}
      {failedNotifications > 0 && <Link href={`${adminPath}/orders?notification=failed`} className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-accent/30 bg-accent/10 px-5 py-4 text-sm"><span>Заказов с ошибкой уведомления: <strong>{failedNotifications}</strong></span><span className="text-xs font-semibold">Проверить <ArrowRight className="ml-1 inline" aria-hidden="true" /></span></Link>}

      {/* Блок последних заказов */}
      <section className="mt-10 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">ПОСЛЕДНИЕ</p><h2 className="font-display mt-2 text-2xl">Новые заказы</h2></div><Link href={`${adminPath}/orders`} className="text-xs font-medium text-foreground hover:underline">Все заказы</Link></div>
        {/* Если заказы есть — список, иначе подсказка */}
        {recentOrders.length ? <div className="divide-y divide-border/70">{recentOrders.map((order) => <Link key={order.id} href={`${adminPath}/orders?q=${encodeURIComponent(order.orderNumber)}`} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"><div className="min-w-40"><p className="text-sm font-semibold">{order.orderNumber}</p><p className="mt-1 text-[11px] text-muted-foreground">{order.customerName} · {formatDateTime(order.createdAt, settings.timeZone)}</p></div><div className="flex items-center gap-3"><Badge variant={order.fulfillment === "DELIVERY" ? "secondary" : "outline"}>{order.fulfillment === "DELIVERY" ? "Доставка" : "Самовывоз"}</Badge><span className="text-sm font-semibold">{formatPrice(order.total.toString())}</span>{(order.deliveries.length ? order.deliveries.every(job => job.status === "sent") : order.telegramSentAt) ? <span className="size-2 rounded-full bg-primary" title="Уведомления отправлены" /> : <span className="size-2 rounded-full bg-accent" title="Нет подтверждения доставки" />}</div></Link>)}</div> : <p className="rounded-2xl bg-secondary/45 px-4 py-8 text-center text-sm text-muted-foreground">Пока нет заказов. Они появятся здесь после оформления.</p>}
      </section>

      {/* Быстрые ссылки на частые действия */}
      <section className="mt-6 grid gap-3 md:grid-cols-3">
        {[{ href: `${adminPath}/products`, title: "Добавить блюдо", copy: "Обновите меню и фотографии." }, { href: `${adminPath}/homepage`, title: "Обновить главную", copy: "Баннеры и порядок блоков." }, { href: `${adminPath}/settings`, title: "Проверить настройки", copy: "Доставка, график и оплата." }].map((item) => <Link key={item.href} href={item.href} className="rounded-2xl border border-border/70 bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40"><p className="font-semibold">{item.title}<ArrowRight className="ml-2 inline" aria-hidden="true" /></p><p className="mt-2 text-xs leading-5 text-muted-foreground">{item.copy}</p></Link>)}
      </section>
    </div>
  )
}
