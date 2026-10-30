"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

const storageKey = "nami-favorites-v1"
const FavoritesContext = createContext<{ ids: string[]; hydrated: boolean; toggle: (id: string) => void } | null>(null)

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]")
      setIds(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 200) : [])
    } catch {
      setIds([])
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(ids))
    } catch {
      // Favorites remain available for the current session if browser storage is unavailable.
    }
  }, [ids, hydrated])

  const toggle = useCallback((id: string) => {
    setIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-200))
  }, [])

  const value = useMemo(() => ({ ids, hydrated, toggle }), [ids, hydrated, toggle])
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites() {
  const value = useContext(FavoritesContext)
  if (!value) throw new Error("useFavorites must be used within FavoritesProvider")
  return value
}
