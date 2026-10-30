"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

const STORAGE_KEY = "nami-recently-viewed-v1"
const MAX_RECENT_PRODUCTS = 12

type RecentlyViewedContextValue = {
  ids: string[]
  hydrated: boolean
  recordViewed: (productId: string) => void
}

const RecentlyViewedContext = createContext<RecentlyViewedContextValue | null>(null)

function parseStoredIds(value: string | null): string[] {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.filter((id): id is string => typeof id === "string" && id.length <= 64))].slice(0, MAX_RECENT_PRODUCTS)
  } catch {
    return []
  }
}

export function RecentlyViewedProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setIds(parseStoredIds(window.localStorage.getItem(STORAGE_KEY)))
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  }, [hydrated, ids])

  const recordViewed = useCallback((productId: string) => {
    setIds((current) => [productId, ...current.filter((id) => id !== productId)].slice(0, MAX_RECENT_PRODUCTS))
  }, [])

  const value = useMemo(() => ({ ids, hydrated, recordViewed }), [ids, hydrated, recordViewed])

  return <RecentlyViewedContext.Provider value={value}>{children}</RecentlyViewedContext.Provider>
}

export function useRecentlyViewed() {
  const context = useContext(RecentlyViewedContext)
  if (!context) throw new Error("useRecentlyViewed must be used within RecentlyViewedProvider")
  return context
}
