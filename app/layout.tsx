// Типы метаданных и параметров экрана
import type { Metadata, Viewport } from "next"
// Провайдер светлой и тёмной темы
import { ThemeProvider } from "@/components/theme-provider"
// Адрес сайта из настроек
import { SITE_URL } from "@/lib/site-config"
// Глобальные стили и цвета
import "./globals.css"

// Метаданные для поисковиков и соцсетей
export const metadata: Metadata = {
  // База для построения полных адресов
  metadataBase: new URL(SITE_URL),
  title: {
    // Заголовок по умолчанию
    default: "NAMI — суши и роллы с доставкой",
    // Шаблон для остальных страниц: «Страница · NAMI»
    template: "%s · NAMI",
  },
  description: "Роллы и сеты NAMI из свежей рыбы и хорошего риса. Собираем вручную после вашего заказа.",
  applicationName: "NAMI",
  // Превью ссылки в соцсетях
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "NAMI",
    title: "NAMI — суши и роллы с доставкой",
    description: "Роллы и сеты NAMI — собираем вручную после вашего заказа.",
    images: [{ url: "/images/nami-editorial-hero.png", width: 1368, height: 768, alt: "Роллы и нигири NAMI" }],
  },
  // Иконка сайта
  icons: { icon: "/icon.svg" },
  // Разрешаем индексацию
  robots: { index: true, follow: true },
}

// Настройки экрана: цветовая схема и цвет адресной строки на телефонах
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    // Цвет для светлой темы
    { media: "(prefers-color-scheme: light)", color: "#f5f1e9" },
    // Цвет для тёмной темы
    { media: "(prefers-color-scheme: dark)", color: "#182c27" },
  ],
}

// Корневой макет: оборачивает все страницы сайта
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    // Язык страницы — русский; цвет фона задан на самом теге html
    <html lang="ru" className="bg-background" suppressHydrationWarning>
      {/* Сглаживание шрифтов */}
      <body className="antialiased">
        {/* Тема: по умолчанию светлая, учитывает настройки устройства */}
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
