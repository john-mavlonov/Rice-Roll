export const STORE_FOOTER_PAGES = [
  { key: "home", label: "Главная", path: "/" },
  { key: "catalog", label: "Каталог", path: "/catalog" },
  { key: "category", label: "Страница категории", path: "/catalog/[slug]" },
  { key: "product", label: "Страница товара", path: "/product/[slug]" },
  { key: "favorites", label: "Избранное", path: "/favorites" },
  { key: "history", label: "История заказов", path: "/history" },
  { key: "checkout", label: "Оформление заказа", path: "/checkout" },
  { key: "orderSuccess", label: "Подтверждение заказа", path: "/checkout/success/[orderNumber]" },
] as const

export type StoreFooterPageKey = (typeof STORE_FOOTER_PAGES)[number]["key"]
export type StoreFooterVisibility = Partial<Record<StoreFooterPageKey, boolean>>

export function parseStoreFooterVisibility(value: string | null | undefined): StoreFooterVisibility {
  if (!value) return {}

  try {
    const parsed: unknown = JSON.parse(value)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}

    const settings = parsed as Record<string, unknown>
    return Object.fromEntries(
      STORE_FOOTER_PAGES.flatMap(({ key }) =>
        typeof settings[key] === "boolean" ? [[key, settings[key] as boolean]] : [],
      ),
    ) as StoreFooterVisibility
  } catch {
    return {}
  }
}

export function getStoreFooterPageKey(pathname: string): StoreFooterPageKey | null {
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/"

  if (normalizedPath === "/") return "home"
  if (normalizedPath === "/catalog") return "catalog"
  if (normalizedPath.startsWith("/catalog/")) return "category"
  if (normalizedPath.startsWith("/product/")) return "product"
  if (normalizedPath === "/favorites") return "favorites"
  if (normalizedPath === "/history") return "history"
  if (normalizedPath === "/checkout/success" || normalizedPath.startsWith("/checkout/success/")) return "orderSuccess"
  if (normalizedPath === "/checkout") return "checkout"

  return null
}

export function shouldShowStoreFooter(pathname: string, visibility: string | null | undefined) {
  const pageKey = getStoreFooterPageKey(pathname)
  if (!pageKey) return true
  return parseStoreFooterVisibility(visibility)[pageKey] ?? true
}
