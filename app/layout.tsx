// Типы метаданных и параметров экрана
import type { Metadata, Viewport } from "next"
// Провайдер светлой и тёмной темы
import { ThemeProvider } from "@/components/theme-provider"
// Адрес сайта из настроек
import { SITE_URL } from "@/lib/site-config"
// Путь админ-панели
import { getAdminPath } from "@/lib/admin-path"
// Безопасное значение темы по умолчанию
import { safeDefaultTheme } from "@/lib/theme-css"
// Настраиваемое имя компании для метаданных
import { getStoreContext } from "@/lib/storefront"
// Глобальные стили и цвета
import "./globals.css"

// Метаданные обновляются вместе с названием компании из админки
export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getStoreContext()
  const title = `${settings.name} — суши и роллы с доставкой`
  const description = settings.tagline || `Суши и роллы с доставкой от ${settings.name}.`

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s · ${settings.name}` },
    description,
    applicationName: settings.name,
    openGraph: {
      type: "website",
      locale: "ru_RU",
      siteName: settings.name,
      title,
      description,
      images: [{ url: "/images/nami-editorial-hero.png", width: 1368, height: 768, alt: `Роллы и нигири ${settings.name}` }],
    },
    icons: {
      icon: settings.faviconUrl
        ? [
            { url: settings.faviconUrl, type: "image/png", sizes: "512x512" },
            { url: "/icon.svg", type: "image/svg+xml" },
          ]
        : "/icon.svg",
    },
    robots: { index: true, follow: true },
  }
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
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [{ settings }, adminPath] = await Promise.all([getStoreContext(), getAdminPath()])

  return (
    // Язык страницы — русский; цвет фона задан на самом теге html
    <html lang="ru" className="bg-background" suppressHydrationWarning>
      {/* Сглаживание шрифтов */}
      <body className="antialiased">
        {/* Тема по умолчанию и наличие переключателя задаются в админке */}
        <ThemeProvider defaultTheme={safeDefaultTheme(settings.defaultTheme)} toggleEnabled={settings.themeToggleEnabled} adminPath={adminPath}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
