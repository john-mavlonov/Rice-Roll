import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

type AdminListPaginationProps = {
  pathname: string
  page: number
  pageCount: number
  pageSize: number
  totalItems: number
  itemLabel: string
  filters?: Record<string, string | undefined>
}

const pageSizes = [10, 20, 50, 100]

export function AdminListPagination({ pathname, page, pageCount, pageSize, totalItems, itemLabel, filters = {} }: AdminListPaginationProps) {
  const activeFilters = Object.entries(filters).filter(([, value]) => Boolean(value))
  const buildHref = (targetPage: number) => {
    const search = new URLSearchParams()
    for (const [key, value] of activeFilters) {
      if (value) search.set(key, value)
    }
    search.set("perPage", String(pageSize))
    search.set("page", String(targetPage))
    return `${pathname}?${search.toString()}`
  }
  const firstItem = totalItems ? (page - 1) * pageSize + 1 : 0
  const lastItem = Math.min(page * pageSize, totalItems)
  const pageSizeId = `${pathname.replaceAll("/", "-")}-page-size`

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground">Показано {firstItem}–{lastItem} из {totalItems} {itemLabel}</p>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <form action={pathname} method="get" className="flex items-center gap-2">
          {activeFilters.map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
          <label htmlFor={pageSizeId} className="text-xs text-muted-foreground">На странице</label>
          <select id={pageSizeId} name="perPage" defaultValue={String(pageSize)} className="h-9 rounded-lg border border-input bg-background px-2 text-sm">
            {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
          <Button type="submit" size="sm" variant="outline" className="rounded-full">Применить</Button>
        </form>
        {pageCount > 1 ? (
          <nav aria-label={`Страницы: ${itemLabel}`} className="flex items-center gap-2">
            <Button nativeButton={false} render={<Link href={buildHref(Math.max(1, page - 1))} />} variant="outline" size="sm" disabled={page <= 1} className="rounded-full">
              <ChevronLeft data-icon="inline-start" aria-hidden="true" />Назад
            </Button>
            <span className="min-w-14 text-center text-xs tabular-nums text-muted-foreground" aria-label={`Страница ${page} из ${pageCount}`}>{page} / {pageCount}</span>
            <Button nativeButton={false} render={<Link href={buildHref(Math.min(pageCount, page + 1))} />} variant="outline" size="sm" disabled={page >= pageCount} className="rounded-full">
              Дальше<ChevronRight data-icon="inline-end" aria-hidden="true" />
            </Button>
          </nav>
        ) : null}
      </div>
    </div>
  )
}
