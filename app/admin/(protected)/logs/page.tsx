// Ссылки между страницами
import Link from "next/link"
// Иконки сортировки и листания
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
// Типы Prisma для безопасных запросов
import { Prisma } from "@prisma/client"
// Бейдж
import { Badge } from "@/components/ui/badge"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Компоненты таблицы
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
// Срок хранения логов и удаление устаревших записей
import { APP_LOG_RETENTION_DAYS, pruneExpiredAppLogs } from "@/lib/app-logger"
// Форматирование даты и времени
import { formatDateTime } from "@/lib/format"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Настройки магазина (нужен часовой пояс)
import { getStoreContext } from "@/lib/storefront"
import { getAdminPath } from "@/lib/admin-path"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Заголовок вкладки; страница закрыта от поисковиков
export const metadata = { title: "Журнал событий", robots: { index: false, follow: false } }

// Сколько записей показывать на одной странице
const pageSize = 50
// Допустимые разделы журнала и их русские названия
const categories = {
  admin: "Админка",
  auth: "Вход",
  database: "База данных",
  geo: "Геоданные",
  notifications: "Уведомления",
  orders: "Заказы",
  storefront: "Витрина",
} as const
// Поля, по которым разрешена сортировка (защита от подмены параметра)
const sortFields = ["createdAt", "level", "category", "event", "statusCode", "durationMs"] as const

// Тип допустимого поля сортировки
type SortField = typeof sortFields[number]
// Параметры адреса: страница, сортировка, фильтры и поиск
type SearchParams = Promise<{ page?: string; sort?: string; order?: string; level?: string; category?: string; q?: string }>

// Проверяет поле сортировки; при неверном значении берёт «по времени»
function normalizedSort(value: string | undefined): SortField {
  return sortFields.includes(value as SortField) ? value as SortField : "createdAt"
}

// Проверяет уровень события; неверное значение отбрасывается
function logLevel(value: string | undefined) {
  return value === "INFO" || value === "WARN" || value === "ERROR" ? value : undefined
}

// Страница журнала событий
export default async function AdminLogsPage({ searchParams }: { searchParams: SearchParams }) {
  // Удаляем записи старше срока хранения
  await pruneExpiredAppLogs()
  // Читаем параметры адреса
  const params = await searchParams
  // Выбранные сортировка и направление
  const sort = normalizedSort(params.sort)
  const direction = params.order === "asc" ? "asc" : "desc"
  // Выбранный уровень и раздел (только допустимые значения)
  const level = logLevel(params.level)
  const category = Object.hasOwn(categories, params.category ?? "") ? params.category : undefined
  // Поисковый запрос: убираем переводы строк и ограничиваем длину
  const query = params.q?.trim().replace(/[\r\n\t]/g, " ").slice(0, 100) ?? ""
  // Номер запрошенной страницы (минимум 1)
  const requestedPage = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  // Собираем условия фильтрации
  const filters: Prisma.AppLogWhereInput[] = []
  if (level) filters.push({ level })
  if (category) filters.push({ category })
  // Поиск по названию события, описанию или маршруту
  if (query) filters.push({ OR: [{ event: { contains: query } }, { message: { contains: query } }, { route: { contains: query } }] })
  // Итоговое условие запроса
  const where: Prisma.AppLogWhereInput = filters.length ? { AND: filters } : {}
  // Сколько записей подходит под фильтры
  const count = await prisma.appLog.count({ where })
  // Число страниц и текущая страница (не больше последней)
  const pageCount = Math.max(1, Math.ceil(count / pageSize))
  const page = Math.min(requestedPage, pageCount)
  // Параллельно загружаем записи страницы и настройки магазина
  const [logs, context, adminPath] = await Promise.all([
    prisma.appLog.findMany({
      where,
      // Сортировка по выбранному полю, при равенстве — по id
      orderBy: [{ [sort]: direction } as Prisma.AppLogOrderByWithRelationInput, { id: "desc" }],
      // Пропускаем записи предыдущих страниц
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    getStoreContext(),
    getAdminPath(),
  ])

  // Собирает адрес страницы журнала с изменёнными параметрами
  const buildHref = (overrides: Partial<Record<"page" | "sort" | "order" | "level" | "category" | "q", string | undefined>> = {}) => {
    // Текущие значения плюс изменения
    const values = { page: String(page), sort, order: direction, level, category, q: query, ...overrides }
    const search = new URLSearchParams()
    // Добавляем только заполненные параметры
    for (const [key, value] of Object.entries(values)) {
      if (value) search.set(key, value)
    }
    return `${adminPath}/logs?${search.toString()}`
  }

  // Заголовок колонки со ссылкой сортировки
  const sortLink = (field: SortField, label: string) => {
    // Повторный клик меняет направление сортировки
    const nextOrder = sort === field && direction === "desc" ? "asc" : "desc"
    // Иконка показывает текущее направление
    const Icon = sort !== field ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown
    return <Link href={buildHref({ sort: field, order: nextOrder, page: "1" })} className="inline-flex items-center gap-1.5 hover:text-foreground">{label}<Icon aria-hidden="true" className="size-3.5" /></Link>
  }

  return (
    <div>
      {/* Заголовок страницы и пояснение о хранении */}
      <header className="mb-7">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ДИАГНОСТИКА</p>
        <h1 className="font-display mt-2 text-4xl tracking-tight">Журнал событий</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Ошибки и события геопоиска, оформления заказов, входа и витрины. Записи старше {APP_LOG_RETENTION_DAYS} дней автоматически удаляются; адреса, контакты, пароли и API-ключи в журнал не записываются.</p>
      </header>

      {/* Форма фильтров: обычный GET-запрос на ту же страницу */}
      <form action={`${adminPath}/logs`} method="get" role="search" className="mb-5 grid gap-3 rounded-2xl border border-border/70 bg-card p-4 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_150px_170px_150px_130px_auto_auto] xl:items-end">
        {/* Поиск по тексту */}
        <div><label htmlFor="log-query" className="mb-1.5 block text-xs font-medium">Поиск по событию</label><Input id="log-query" name="q" defaultValue={query} maxLength={100} placeholder="Название, описание или маршрут" /></div>
        {/* Фильтр по уровню */}
        <div><label htmlFor="log-level" className="mb-1.5 block text-xs font-medium">Уровень</label><select id="log-level" name="level" defaultValue={level ?? ""} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все</option><option value="ERROR">Ошибка</option><option value="WARN">Предупреждение</option><option value="INFO">Информация</option></select></div>
        {/* Фильтр по разделу */}
        <div><label htmlFor="log-category" className="mb-1.5 block text-xs font-medium">Раздел</label><select id="log-category" name="category" defaultValue={category ?? ""} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">Все разделы</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        {/* Выбор поля сортировки */}
        <div><label htmlFor="log-sort" className="mb-1.5 block text-xs font-medium">Сортировать</label><select id="log-sort" name="sort" defaultValue={sort} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="createdAt">По времени</option><option value="level">По уровню</option><option value="category">По разделу</option><option value="event">По событию</option><option value="statusCode">По HTTP-коду</option><option value="durationMs">По длительности</option></select></div>
        {/* Направление сортировки */}
        <div><label htmlFor="log-order" className="mb-1.5 block text-xs font-medium">Порядок</label><select id="log-order" name="order" defaultValue={direction} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="desc">Сначала новые</option><option value="asc">Сначала старые</option></select></div>
        {/* Применить фильтры или сбросить их */}
        <Button type="submit" className="rounded-full">Применить</Button>
        <Button nativeButton={false} render={<Link href={`${adminPath}/logs`} />} variant="outline" className="rounded-full">Сбросить</Button>
      </form>

      {/* Счётчик найденных записей и номер страницы */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"><span>Найдено записей: {count}</span><span>Страница {page} из {pageCount}</span></div>
      {/* Таблица записей */}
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
              // Вид бейджа зависит от уровня события
              const variant = log.level === "ERROR" ? "destructive" : log.level === "WARN" ? "outline" : "secondary"
              // Детали пробуем красиво отформатировать как JSON
              let details = log.details
              if (log.details) {
                try { details = JSON.stringify(JSON.parse(log.details), null, 2) } catch { details = log.details }
              }
              return (
                <TableRow key={log.id}>
                  {/* Время в часовом поясе магазина */}
                  <TableCell className="text-xs tabular-nums">{formatDateTime(log.createdAt, context.settings.timeZone)}</TableCell>
                  {/* Уровень события */}
                  <TableCell><Badge variant={variant} className={log.level === "WARN" ? "border-accent text-foreground" : undefined}>{log.level === "WARN" ? "Предупреждение" : log.level === "ERROR" ? "Ошибка" : "Информация"}</Badge></TableCell>
                  {/* Раздел по-русски */}
                  <TableCell className="text-xs">{categories[log.category as keyof typeof categories] ?? log.category}</TableCell>
                  {/* Код события */}
                  <TableCell className="font-mono text-xs">{log.event}</TableCell>
                  {/* HTTP-код и длительность в миллисекундах */}
                  <TableCell className="tabular-nums">{log.statusCode ?? "—"}</TableCell>
                  <TableCell className="tabular-nums">{log.durationMs ?? "—"}</TableCell>
                  {/* Маршрут запроса */}
                  <TableCell className="font-mono text-xs">{log.route ?? "—"}</TableCell>
                  {/* Описание и раскрывающиеся детали */}
                  <TableCell className="min-w-64 max-w-[28rem] whitespace-normal text-xs leading-5"><p>{log.message}</p>{details && <details className="mt-1"><summary className="cursor-pointer text-primary">Детали</summary><pre className="mt-2 max-w-full overflow-x-auto rounded-lg bg-muted p-2 font-mono text-[10px] leading-4">{details}</pre></details>}</TableCell>
                </TableRow>
              )
            })}
            {/* Пустое состояние */}
            {!logs.length && <TableRow><TableCell colSpan={8} className="h-32 text-center text-sm text-muted-foreground">По заданным условиям записей нет.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </section>

      {/* Листание страниц показывается, если страниц больше одной */}
      {pageCount > 1 && <nav aria-label="Страницы журнала" className="mt-6 flex items-center justify-center gap-3"><Button nativeButton={false} render={<Link href={buildHref({ page: String(Math.max(1, page - 1)) })} />} variant="outline" size="sm" disabled={page <= 1} className="rounded-full"><ChevronLeft data-icon="inline-start" aria-hidden="true" />Назад</Button><span className="text-xs text-muted-foreground">{page} / {pageCount}</span><Button nativeButton={false} render={<Link href={buildHref({ page: String(Math.min(pageCount, page + 1)) })} />} variant="outline" size="sm" disabled={page >= pageCount} className="rounded-full">Дальше<ChevronRight data-icon="inline-end" aria-hidden="true" /></Button></nav>}
    </div>
  )
}
