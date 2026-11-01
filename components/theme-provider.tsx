// Компонент работает в браузере: тема хранится на стороне пользователя
"use client"

// Провайдер тем из библиотеки next-themes
import { ThemeProvider as NextThemesProvider } from "next-themes"
// Тип пропсов провайдера
import type { ComponentProps } from "react"

// Тонкая обёртка над провайдером: передаёт все настройки дальше без изменений
export function ThemeProvider(props: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props} />
}
