// Страницы витрины, для которых в админке можно включать или скрывать футер
export const STORE_FOOTER_PAGES = [
  // Главная страница
  { key: "home", label: "Главная", path: "/" },
  // Каталог всех блюд
  { key: "catalog", label: "Каталог", path: "/catalog" },
  // Страница одной категории
  { key: "category", label: "Страница категории", path: "/catalog/[slug]" },
  // Карточка товара
  { key: "product", label: "Страница товара", path: "/product/[slug]" },
  // Избранное
  { key: "favorites", label: "Избранное", path: "/favorites" },
  // История заказов
  { key: "history", label: "История заказов", path: "/history" },
  // Оформление заказа
  { key: "checkout", label: "Оформление заказа", path: "/checkout" },
  // Страница «Спасибо за заказ»
  { key: "orderSuccess", label: "Подтверждение заказа", path: "/checkout/success/[orderNumber]" },
] as const

// Тип: ключ одной из страниц
export type StoreFooterPageKey = (typeof STORE_FOOTER_PAGES)[number]["key"]
// Тип: словарь «страница -> показывать ли футер»
export type StoreFooterVisibility = Partial<Record<StoreFooterPageKey, boolean>>

// Разбирает строку JSON из базы в безопасный словарь видимости
export function parseStoreFooterVisibility(value: string | null | undefined): StoreFooterVisibility {
  // Пустое значение — настроек нет
  if (!value) return {}

  // Защищаемся от битого JSON
  try {
    // Парсим строку
    const parsed: unknown = JSON.parse(value)
    // Принимаем только обычный объект
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}

    // Приводим к словарю неизвестных значений
    const settings = parsed as Record<string, unknown>
    // Собираем объект только из известных страниц
    return Object.fromEntries(
      // Проходим по списку страниц
      STORE_FOOTER_PAGES.flatMap(({ key }) =>
        // Берём значение, только если оно true/false
        typeof settings[key] === "boolean" ? [[key, settings[key] as boolean]] : [],
      ),
    ) as StoreFooterVisibility
  } catch {
    // При ошибке разбора считаем, что настроек нет
    return {}
  }
}

// Определяет ключ страницы по адресу в браузере
export function getStoreFooterPageKey(pathname: string): StoreFooterPageKey | null {
  // Убираем завершающие слэши, кроме корня
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/"

  // Главная
  if (normalizedPath === "/") return "home"
  // Каталог
  if (normalizedPath === "/catalog") return "catalog"
  // Любая категория
  if (normalizedPath.startsWith("/catalog/")) return "category"
  // Любой товар
  if (normalizedPath.startsWith("/product/")) return "product"
  // Избранное
  if (normalizedPath === "/favorites") return "favorites"
  // История заказов
  if (normalizedPath === "/history") return "history"
  // Страница успешного заказа
  if (normalizedPath === "/checkout/success" || normalizedPath.startsWith("/checkout/success/")) return "orderSuccess"
  // Оформление заказа
  if (normalizedPath === "/checkout") return "checkout"

  // Остальные страницы в списке не участвуют
  return null
}

// Решает, показывать ли футер на странице
export function shouldShowStoreFooter(pathname: string, visibility: string | null | undefined) {
  if (/^\/orders\/[^/]+\/?$/.test(pathname)) return false
  // Находим ключ текущей страницы
  const pageKey = getStoreFooterPageKey(pathname)
  // Для страниц вне списка футер всегда виден
  if (!pageKey) return true
  // Для остальных берём настройку, по умолчанию — показывать
  return parseStoreFooterVisibility(visibility)[pageKey] ?? true
}
