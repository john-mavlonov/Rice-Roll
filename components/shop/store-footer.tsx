// Компонент работает в браузере: ему нужен текущий адрес страницы
"use client"

// Тип содержимого
import type { ReactNode } from "react"
// Хук с текущим путём страницы
import { usePathname } from "next/navigation"
// Правило: показывать ли подвал на этой странице
import { shouldShowStoreFooter } from "@/lib/storefront-pages"

// Обёртка подвала: показывает его только там, где это разрешено настройками
export function StoreFooter({ visibility, children }: { visibility: string; children: ReactNode }) {
  // Если путь неизвестен, считаем, что это главная
  const pathname = usePathname() ?? "/"

  // На странице, где подвал отключён, не рисуем ничего
  if (!shouldShowStoreFooter(pathname, visibility)) return null

  return children
}
