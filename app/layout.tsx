// Типы метаданных и параметров экрана
import type { Metadata, Viewport } from "next"
// Провайдер светлой и тёмной темы
import { ThemeProvider } from "@/components/theme-provider"
// Адрес сайта из настроек
import { SITE_URL } from "@/lib/site-config"
// Настраиваемое имя компании для метаданных
import { getStoreContext } from "@/lib/storefront"
import { getThemePalettes } from "@/lib/theme-settings"
import { themePalettesToRootStyle } from "@/lib/theme-palettes"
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
    icons: { icon: "/icon.svg" },
    robots: { index: true, follow: true },
  }
}

// Цвет адресной строки следует выбранным цветам темы
export async function generateViewport(): Promise<Viewport> {
  const palettes = await getThemePalettes()
  return {
    colorScheme: "light dark",
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: palettes.light.background },
      { media: "(prefers-color-scheme: dark)", color: palettes.dark.background },
    ],
  }
}

// Корневой макет: оборачивает все страницы сайта
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const palettes = await getThemePalettes()
  return (
    // Язык страницы — русский; палитры обеих тем заданы на корневом элементе
    <html lang="ru" className="theme-palette-root bg-background" style={themePalettesToRootStyle(palettes)} suppressHydrationWarning>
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
