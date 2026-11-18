// Компонент интерактивный: список хранится в браузере
"use client"

// Инструменты React для общего состояния (контекста)
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

// Ключ в localStorage
const STORAGE_KEY = "nami-recently-viewed-v1"
// Сколько просмотренных товаров помним
const MAX_RECENT_PRODUCTS = 12

// Что контекст отдаёт компонентам
type RecentlyViewedContextValue = {
  // id просмотренных товаров, самые свежие первыми
  ids: string[]
  // Прочитан ли список из хранилища
  hydrated: boolean
  // Запомнить просмотр товара
  recordViewed: (productId: string) => void
}

// Общий контекст
const RecentlyViewedContext = createContext<RecentlyViewedContextValue | null>(null)

// Безопасно разбирает сохранённую строку в список id
function parseStoredIds(value: string | null): string[] {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    // Оставляем только короткие строки, убираем дубли и обрезаем по лимиту
    return [...new Set(parsed.filter((id): id is string => typeof id === "string" && id.length <= 64))].slice(0, MAX_RECENT_PRODUCTS)
  } catch {
    return []
  }
}

// Провайдер недавно просмотренных товаров
export function RecentlyViewedProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([])
  const [hydrated, setHydrated] = useState(false)

  // При первом показе читаем список из хранилища
  useEffect(() => {
    setIds(parseStoredIds(window.localStorage.getItem(STORAGE_KEY)))
    setHydrated(true)
  }, [])

  // После изменений сохраняем список обратно
  useEffect(() => {
    if (hydrated) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  }, [hydrated, ids])

  // Ставит товар в начало списка; если он уже был — переносит наверх без дубля
  const recordViewed = useCallback((productId: string) => {
    setIds((current) => [productId, ...current.filter((id) => id !== productId)].slice(0, MAX_RECENT_PRODUCTS))
  }, [])

  const value = useMemo(() => ({ ids, hydrated, recordViewed }), [ids, hydrated, recordViewed])

  return <RecentlyViewedContext.Provider value={value}>{children}</RecentlyViewedContext.Provider>
}

// Хук для доступа к недавно просмотренным
export function useRecentlyViewed() {
  const context = useContext(RecentlyViewedContext)
  // Защита от использования вне провайдера
  if (!context) throw new Error("useRecentlyViewed must be used within RecentlyViewedProvider")
  return context
}
