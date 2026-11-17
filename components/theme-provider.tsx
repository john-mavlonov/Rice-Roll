// Компонент работает в браузере: тема хранится на стороне пользователя
"use client"

// Провайдер тем из библиотеки next-themes
import { ThemeProvider as NextThemesProvider } from "next-themes"
// Текущий путь страницы
import { usePathname } from "next/navigation"
// Типы
import type { ReactNode } from "react"

// Провайдер темы сайта: тема по умолчанию и блокировка переключения берутся из настроек магазина
export function ThemeProvider({
  children,
  defaultTheme,
  toggleEnabled,
  adminPath,
}: {
  children: ReactNode
  defaultTheme: "light" | "dark" | "system"
  toggleEnabled: boolean
  adminPath: string
}) {
  const pathname = usePathname() ?? "/"
  // Админ-панель всегда сохраняет личный выбор темы, даже если на витрине переключатель отключён
  const inAdmin = [adminPath, "/admin"].some((base) => pathname === base || pathname.startsWith(`${base}/`))
  // Если переключатель выключен, витрина всегда показывается в теме по умолчанию
  const forcedTheme = !toggleEnabled && !inAdmin && defaultTheme !== "system" ? defaultTheme : undefined

  return (
    <NextThemesProvider attribute="class" defaultTheme={defaultTheme} enableSystem forcedTheme={forcedTheme}>
      {children}
    </NextThemesProvider>
  )
}
