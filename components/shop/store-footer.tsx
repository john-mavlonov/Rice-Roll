"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { shouldShowStoreFooter } from "@/lib/storefront-pages"

export function StoreFooter({ visibility, children }: { visibility: string; children: ReactNode }) {
  const pathname = usePathname() ?? "/"

  if (!shouldShowStoreFooter(pathname, visibility)) return null

  return children
}
