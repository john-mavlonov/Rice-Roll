export const HOME_CATEGORY_LAYOUTS = [
  { key: "mobile", columns: 2, visibilityClass: "flex sm:hidden" },
  { key: "tablet", columns: 3, visibilityClass: "hidden sm:flex lg:hidden" },
  { key: "desktop", columns: 4, visibilityClass: "hidden lg:flex" },
] as const

export type HomeCategoryPage<T> = {
  items: T[]
  columns: number
  rows: number
}

export function paginateHomeCategoryItems<T>(items: T[], columns: number, maxRows: number): HomeCategoryPage<T>[] {
  const columnLimit = Math.max(1, Math.floor(columns))
  const rowLimit = Math.max(1, Math.min(3, Math.floor(maxRows)))
  const pageSize = columnLimit * rowLimit
  const pageColumns = items.length === 1 ? 1 : columnLimit
  const pages: HomeCategoryPage<T>[] = []

  for (let start = 0; start < items.length; start += pageSize) {
    const pageItems = items.slice(start, start + pageSize)

    pages.push({
      items: pageItems,
      columns: pageColumns,
      rows: Math.max(1, Math.ceil(pageItems.length / pageColumns)),
    })
  }

  return pages
}
