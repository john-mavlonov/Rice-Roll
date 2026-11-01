// Компонент интерактивный: избранное хранится в браузере
"use client"

// Инструменты React для общего состояния (контекста)
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

// Ключ, под которым избранное хранится в localStorage
const storageKey = "nami-favorites-v1"
// Контекст избранного: список id, флаг загрузки и функция переключения
const FavoritesContext = createContext<{ ids: string[]; hydrated: boolean; toggle: (id: string) => void } | null>(null)

// Провайдер избранного: оборачивает приложение и раздаёт состояние
export function FavoritesProvider({ children }: { children: ReactNode }) {
  // id избранных товаров
  const [ids, setIds] = useState<string[]>([])
  // Прочитано ли избранное из хранилища
  const [hydrated, setHydrated] = useState(false)

  // При первом показе читаем избранное из localStorage
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]")
      // Принимаем только строки, не больше 200 штук
      setIds(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 200) : [])
    } catch {
      setIds([])
    }
    setHydrated(true)
  }, [])

  // После изменений сохраняем список обратно
  useEffect(() => {
    // Пока не загрузили — не перезаписываем данные пустым списком
    if (!hydrated) return
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(ids))
    } catch {
      // Если хранилище недоступно, избранное остаётся только на время сессии
    }
  }, [ids, hydrated])

  // Добавляет товар в избранное или убирает, если он уже там
  const toggle = useCallback((id: string) => {
    setIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-200))
  }, [])

  // Значение контекста пересоздаётся только при реальных изменениях
  const value = useMemo(() => ({ ids, hydrated, toggle }), [ids, hydrated, toggle])
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

// Хук для доступа к избранному из компонентов внутри провайдера
export function useFavorites() {
  const value = useContext(FavoritesContext)
  // Защита от использования вне FavoritesProvider
  if (!value) throw new Error("useFavorites must be used within FavoritesProvider")
  return value
}
