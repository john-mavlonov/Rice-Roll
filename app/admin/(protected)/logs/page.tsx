import Link from "next/link"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import { Prisma } from "@prisma/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { APP_LOG_RETENTION_DAYS, pruneExpiredAppLogs } from "@/lib/app-logger"
import { formatDateTime } from "@/lib/format"
import { prisma } from "@/lib/db"
import { getStoreContext } from "@/lib/storefront"

export const dynamic = "force-dynamic"
export const metadata = { title: "Журнал событий", robots: { index: false, follow: false } }

const pageSize = 50
const categories = {
  admin: "Админка",
  auth: "Вход",
  database: "База данных",
  geo: "Геоданные",
  notifications: "Уведомления",
  orders: "Заказы",
  storefront: "Витрина",
} as const
const sortFields = ["createdAt", "level", "category", "event", "statusCode", "durationMs"] as const

type SortField = typeof sortFields[number]
type SearchParams = Promise<{ page?: string; sort?: string; order?: string; level?: string; category?: string; q?: string }>

function normalizedSort(value: string | undefined): SortField {
  return sortFields.includes(value as SortField) ? value as SortField : "createdAt"
}

function logLevel(value: string | undefined) {
  return value === "INFO" || value === "WARN" || value === "ERROR" ? value : undefined
}

export default async function AdminLogsPage({ searchParams }: { searchParams: SearchParams }) {
  await pruneExpiredAppLogs()
  const params = await searchParams
  const sort = normalizedSort(params.sort)
  const direction = params.order === "asc" ? "asc" : "desc"
  const level = logLevel(params.level)
  const category = Object.hasOwn(categories, params.category ?? "") ? params.category : undefined
  const query = params.q?.trim().replace(/[\r\n\t]/g, " ").slice(0, 100) ?? ""
  const requestedPage = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  const filters: Prisma.AppLogWhereInput[] = []
  if (level) filters.push({ level })
  if (category) filters.push({ category })
  if (query) filters.push({ OR: [{ event: { contains: query } }, { message: { contains: query } }, { route: { contains: query } }] })
  const where: Prisma.AppLogWhereInput = filters.length ? { AND: filters } : {}
  const count = await prisma.appLog.count({ where })
  const pageCount = Math.max(1, Math.ceil(count / pageSize))
  const page = Math.min(requestedPage, pageCount)
  const [logs, context] = await Promise.all([
    prisma.appLog.findMany({
      where,
      orderBy: [{ [sort]: direction } as Prisma.AppLogOrderByWithRelationInput, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    getStoreContext(),
  ])

  const buildHref = (overrides: Partial<Record<"page" | "sort" | "order" | "level" | "category" | "q", string | undefined>> = {}) => {
    const values = { page: String(page), sort, order: direction, level, category, q: query, ...overrides }
    const search = new URLSearchParams()
    for (const [key, value] of Object.entries(values)) {
      if (value) search.set(key, value)
    }
    return `/admin/logs?${search.toString()}`
  }

  const sortLink = (field: SortField, label: string) => {
    const nextOrder = sort === field && direction === "desc" ? "asc" : "desc"
    const Icon = sort !== field ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown
    return <Link href={buildHref({ sort: field, order: nextOrder, page: "1" })} className="inline-flex items-center gap-1.5 hover:text-foreground">{label}<Icon aria-hidden="true" className="size-3.5" /></Link>
  }

  return (
    <div>
      <header className="mb-7">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ДИАГНОСТИКА</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight">Журнал событий</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Ошибки и события геопоиска, оформления заказов, входа и витрины. Записи старше {APP_LOG_RETENTION_DAYS} дней автоматически удаляются; адреса, контакты, пароли и API-ключи в журнал не записываются.</p>
      </header>

      <form action="/admin/logs" method="get" role="search" className="mb-5 grid gap-3 rounded-2xl border border-border/70 bg-card p-4 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_150px_170px_150px_130px_auto_auto] xl:items-end">
        <div><label htmlFor="log-query" className="mb-1.5 block text-xs font-medium">Поиск по событию</label><Input id="log-query" name="q" defaultValue={query} maxLength={100} placeholder="Название, описание или маршрут" /></div>
        <div><label htmlFor="log-level" className="mb-1.5 block text-xs font-medium">Уровень</label><select id="log-level" name="level" defaultValue={level ?? ""} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все</option><option value="ERROR">Ошибка</option><option value="WARN">Предупреждение</option><option value="INFO">Информация</option></select></div>
        <div><label htmlFor="log-category" className="mb-1.5 block text-xs font-medium">Раздел</label><select id="log-category" name="category" defaultValue={category ?? ""} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все разделы</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        <div><label htmlFor="log-sort" className="mb-1.5 block text-xs font-medium">Сортировать</label><select id="log-sort" name="sort" defaultValue={sort} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="createdAt">По времени</option><option value="level">По уровню</option><option value="category">По разделу</option><option value="event">По событию</option><option value="statusCode">По HTTP-коду</option><option value="durationMs">По длительности</option></select></div>
        <div><label htmlFor="log-order" className="mb-1.5 block text-xs font-medium">Порядок</label><select id="log-order" name="order" defaultValue={direction} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="desc">Сначала новые</option><option value="asc">Сначала старые</option></select></div>
        <Button type="submit" className="rounded-full">Применить</Button>
        <Button nativeButton={false} render={<Link href="/admin/logs" />} variant="outline" className="rounded-full">Сбросить</Button>
      </form>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"><span>Найдено записей: {count}</span><span>Страница {page} из {pageCount}</span></div>
      <section className="rounded-2xl border border-border/70 bg-card p-2 sm:p-4" aria-label="Записи журнала">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{sortLink("createdAt", "Время")}</TableHead>
              <TableHead>{sortLink("level", "Уровень")}</TableHead>
              <TableHead>{sortLink("category", "Раздел")}</TableHead>
              <TableHead>{sortLink("event", "Событие")}</TableHead>
              <TableHead>{sortLink("statusCode", "HTTP")}</TableHead>
              <TableHead>{sortLink("durationMs", "мс")}</TableHead>
              <TableHead>Маршрут</TableHead>
              <TableHead>Описание и детали</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => {
              const variant = log.level === "ERROR" ? "destructive" : log.level === "WARN" ? "outline" : "secondary"
              let details = log.details
              if (log.details) {
                try { details = JSON.stringify(JSON.parse(log.details), null, 2) } catch { details = log.details }
              }
              return (
                <TableRow key={log.id}>
                  <TableCell className="text-xs tabular-nums">{formatDateTime(log.createdAt, context.settings.timeZone)}</TableCell>
                  <TableCell><Badge variant={variant} className={log.level === "WARN" ? "border-accent text-foreground" : undefined}>{log.level === "WARN" ? "Предупреждение" : log.level === "ERROR" ? "Ошибка" : "Информация"}</Badge></TableCell>
                  <TableCell className="text-xs">{categories[log.category as keyof typeof categories] ?? log.category}</TableCell>
                  <TableCell className="font-mono text-xs">{log.event}</TableCell>
                  <TableCell className="tabular-nums">{log.statusCode ?? "—"}</TableCell>
                  <TableCell className="tabular-nums">{log.durationMs ?? "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{log.route ?? "—"}</TableCell>
                  <TableCell className="min-w-64 max-w-[28rem] whitespace-normal text-xs leading-5"><p>{log.message}</p>{details && <details className="mt-1"><summary className="cursor-pointer text-primary">Детали</summary><pre className="mt-2 max-w-full overflow-x-auto rounded-lg bg-muted p-2 font-mono text-[10px] leading-4">{details}</pre></details>}</TableCell>
                </TableRow>
              )
            })}
            {!logs.length && <TableRow><TableCell colSpan={8} className="h-32 text-center text-sm text-muted-foreground">По заданным условиям записей нет.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </section>

      {pageCount > 1 && <nav aria-label="Страницы журнала" className="mt-6 flex items-center justify-center gap-3"><Button nativeButton={false} render={<Link href={buildHref({ page: String(Math.max(1, page - 1)) })} />} variant="outline" size="sm" disabled={page <= 1} className="rounded-full"><ChevronLeft data-icon="inline-start" aria-hidden="true" />Назад</Button><span className="text-xs text-muted-foreground">{page} / {pageCount}</span><Button nativeButton={false} render={<Link href={buildHref({ page: String(Math.min(pageCount, page + 1)) })} />} variant="outline" size="sm" disabled={page >= pageCount} className="rounded-full">Дальше<ChevronRight data-icon="inline-end" aria-hidden="true" /></Button></nav>}
    </div>
  )
}
