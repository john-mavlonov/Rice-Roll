import type { Prisma } from "@prisma/client"

export const MENU_PRODUCT_SORT_KEYS = ["newest", "oldest", "price-asc", "price-desc", "popular", "orders", "rating"] as const
export const MENU_GLOBAL_SORT_KEYS = ["categories", ...MENU_PRODUCT_SORT_KEYS] as const

export type MenuProductSort = (typeof MENU_PRODUCT_SORT_KEYS)[number]
export type MenuGlobalSort = (typeof MENU_GLOBAL_SORT_KEYS)[number]
export type MenuDisplaySettings = {
  categoryOrder: string[]
  categorySorts: Record<string, MenuProductSort>
  globalSort: MenuGlobalSort
}

export const MENU_PRODUCT_SORT_OPTIONS: { value: MenuProductSort; label: string }[] = [
  { value: "newest", label: "По дате добавления — сначала новые" },
  { value: "oldest", label: "По дате добавления — сначала старые" },
  { value: "price-asc", label: "По возрастанию цены" },
  { value: "price-desc", label: "По убыванию цены" },
  { value: "popular", label: "По популярности" },
  { value: "orders", label: "По количеству заказов" },
  { value: "rating", label: "По рейтингу" },
]

export const MENU_GLOBAL_SORT_OPTIONS: { value: MenuGlobalSort; label: string }[] = [
  { value: "categories", label: "Сначала категории, внутри — свой порядок" },
  ...MENU_PRODUCT_SORT_OPTIONS.map(({ value, label }) => ({ value, label })),
]

const isMenuProductSort = (value: unknown): value is MenuProductSort =>
  typeof value === "string" && MENU_PRODUCT_SORT_KEYS.some((key) => key === value)

const isMenuGlobalSort = (value: unknown): value is MenuGlobalSort =>
  typeof value === "string" && MENU_GLOBAL_SORT_KEYS.some((key) => key === value)

function parseJson(value: string | undefined, fallback: unknown) {
  if (!value) return fallback
  try {
    return JSON.parse(value) as unknown
  } catch {
    return fallback
  }
}

export function parseMenuDisplaySettings(row: {
  categoryOrder: string
  categorySorts: string
  globalSort: string
} | null | undefined): MenuDisplaySettings {
  const categoryOrderValue = parseJson(row?.categoryOrder, [])
  const categorySortsValue = parseJson(row?.categorySorts, {})
  const categoryOrder = Array.isArray(categoryOrderValue)
    ? categoryOrderValue.filter((id): id is string => typeof id === "string" && id.length <= 80).slice(0, 500)
    : []
  const categorySorts: Record<string, MenuProductSort> = {}

  if (categorySortsValue && typeof categorySortsValue === "object" && !Array.isArray(categorySortsValue)) {
    for (const [categoryId, sort] of Object.entries(categorySortsValue)) {
      if (categoryId.length <= 80 && isMenuProductSort(sort)) categorySorts[categoryId] = sort
    }
  }

  return {
    categoryOrder,
    categorySorts,
    globalSort: isMenuGlobalSort(row?.globalSort) ? row.globalSort : "newest",
  }
}

export function orderMenuCategories<T extends { id: string; name: string; sortOrder: number }>(categories: T[], categoryOrder: string[]) {
  const fallbackOrder = [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "ru-RU"))
  const categoriesById = new Map(fallbackOrder.map((category) => [category.id, category]))
  const seen = new Set<string>()
  const ordered: T[] = []

  for (const id of categoryOrder) {
    const category = categoriesById.get(id)
    if (category && !seen.has(id)) {
      ordered.push(category)
      seen.add(id)
    }
  }

  for (const category of fallbackOrder) {
    if (!seen.has(category.id)) ordered.push(category)
  }

  return ordered
}

export function getMenuProductOrderBy(sort: MenuProductSort): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "oldest":
      return [{ createdAt: "asc" }, { id: "asc" }]
    case "price-asc":
      return [{ price: "asc" }, { createdAt: "desc" }, { id: "asc" }]
    case "price-desc":
      return [{ price: "desc" }, { createdAt: "desc" }, { id: "asc" }]
    case "popular":
      return [{ isPopular: "desc" }, { createdAt: "desc" }, { id: "asc" }]
    case "orders":
      return [{ orderItems: { _count: "desc" } }, { createdAt: "desc" }, { id: "asc" }]
    case "rating":
      return [{ rating: "desc" }, { createdAt: "desc" }, { id: "asc" }]
    case "newest":
    default:
      return [{ createdAt: "desc" }, { id: "asc" }]
  }
}
