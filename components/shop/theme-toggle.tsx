// Компонент интерактивный: работает в браузере
"use client"

// Хуки React
import { useEffect, useState } from "react"
// Хук для чтения и смены темы
import { useTheme } from "next-themes"
// Иконки луны и солнца
import { Moon, Sun } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"

// Кнопка переключения светлой и тёмной темы
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  // Тема известна только в браузере; до монтирования показываем нейтральное состояние
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  // Тёмная ли тема сейчас
  const isDark = mounted && resolvedTheme === "dark"
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      // Подпись описывает действие, а не текущее состояние
      aria-label={isDark ? "Включить светлую тему" : "Включить тёмную тему"}
      title={isDark ? "Светлая тема" : "Тёмная тема"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {/* В тёмной теме показываем солнце, в светлой — луну */}
      {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  )
}
