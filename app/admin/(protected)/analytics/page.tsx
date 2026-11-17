import { BarChart3, ClipboardList, Package, Wallet } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { OrderAnalyticsChart } from "@/components/admin/order-analytics-chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate, formatPrice } from "@/lib/format"
import { getOrderAnalytics, resolveAnalyticsRange, type AnalyticsGrouping } from "@/lib/order-analytics"
import { getStoreContext } from "@/lib/storefront"
import { getAdminPath } from "@/lib/admin-path"

export const dynamic = "force-dynamic"
export const metadata = {
  title: "Статистика",
  robots: { index: false, follow: false },
}

type SearchParams = Promise<{ from?: string; to?: string; grouping?: string }>

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const [{ settings }, adminPath] = await Promise.all([getStoreContext(), getAdminPath()])
  const grouping: AnalyticsGrouping = params.grouping === "week" ? "week" : "day"
  const range = resolveAnalyticsRange(params.from, params.to, settings.timeZone)
  const analytics = await getOrderAnalytics(range, grouping, settings.timeZone)
  const periodLabel = `${formatDate(range.startAt, settings.timeZone)} — ${formatDate(new Date(range.endAt.getTime() - 1), settings.timeZone)}`
  const stats = [
    { label: "Заказы", value: String(analytics.orderCount), detail: "Создано за период", icon: ClipboardList },
    { label: "Выручка", value: formatPrice(analytics.revenueCents / 100), detail: "Заказы и доставка", icon: Wallet },
    { label: "Средний чек", value: formatPrice(analytics.averageOrderCents / 100), detail: "По всем заказам периода", icon: BarChart3 },
    { label: "Продано товаров", value: String(analytics.unitsSold), detail: "Количество единиц", icon: Package },
  ]

  return (
    <div>
      <header className="mb-7">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ОТЧЁТЫ</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight">Статистика заказов</h1>
        <p className="mt-2 text-sm text-muted-foreground">Заказы, выручка и популярность товаров · {periodLabel}</p>
      </header>

      <form action={`${adminPath}/analytics`} method="get" className="mb-6 grid gap-3 rounded-2xl border border-border/70 bg-card p-4 sm:grid-cols-[1fr_1fr_180px_auto] sm:items-end">
        <div className="grid gap-2">
          <label htmlFor="analytics-from" className="text-xs font-medium">С даты</label>
          <Input id="analytics-from" name="from" type="date" required defaultValue={range.from} className="min-w-0" />
        </div>
        <div className="grid gap-2">
          <label htmlFor="analytics-to" className="text-xs font-medium">По дату</label>
          <Input id="analytics-to" name="to" type="date" required defaultValue={range.to} className="min-w-0" />
        </div>
        <div className="grid gap-2">
          <label htmlFor="analytics-grouping" className="text-xs font-medium">Группировка</label>
          <select id="analytics-grouping" name="grouping" defaultValue={grouping} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
            <option value="day">По дням</option>
            <option value="week">По неделям</option>
          </select>
        </div>
        <Button type="submit" className="rounded-full">Показать</Button>
      </form>

      {range.limited && <p role="status" className="mb-5 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm">Период ограничен последними 366 днями, чтобы отчёт загружался быстро.</p>}

      <section aria-label="Итоги за период" className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, detail, icon: Icon }) => (
          <Card key={label}>
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle className="text-sm text-muted-foreground">{label}</CardTitle>
              <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><Icon aria-hidden="true" className="size-4" /></span>
            </CardHeader>
            <CardContent>
              <p className="font-display text-3xl tracking-tight">{value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      {!analytics.orderCount && <p role="status" className="mb-5 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">За этот период заказов нет. Выберите другой промежуток или проверьте отчёт позже.</p>}
      <OrderAnalyticsChart data={analytics.chart} />

      <section className="mt-6 rounded-3xl border border-border/70 bg-card p-5 sm:p-7">
        <div className="mb-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">СПРОС</p>
          <h2 className="font-display mt-2 text-2xl">Популярные товары</h2>
          <p className="mt-2 text-sm text-muted-foreground">Сортировка по количеству проданных штук за выбранный период.</p>
        </div>
        {analytics.popularProducts.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Товар</TableHead>
                <TableHead className="text-right">Штук</TableHead>
                <TableHead className="text-right">В заказах</TableHead>
                <TableHead className="text-right">Выручка</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {analytics.popularProducts.map((product, index) => (
                <TableRow key={product.key}>
                  <TableCell className="max-w-[280px] truncate font-medium">{index + 1}. {product.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{product.units}</TableCell>
                  <TableCell className="text-right tabular-nums">{product.orderCount}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatPrice(product.revenueCents / 100)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Пока нет продаж за выбранный период.</p>
        )}
      </section>
    </div>
  )
}
