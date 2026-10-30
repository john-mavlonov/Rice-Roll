import type { Metadata, Viewport } from "next"
import { Toaster } from "@/components/ui/sonner"
import { ThemeProvider } from "@/components/theme-provider"
import { SITE_URL } from "@/lib/site-config"
import "./globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "NAMI — суши и роллы с доставкой",
    template: "%s · NAMI",
  },
  description: "Роллы и сеты, которые собираем вручную — из свежей рыбы и хорошего риса. Доставка и самовывоз.",
  applicationName: "NAMI",
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "NAMI",
    title: "NAMI — суши и роллы с доставкой",
    description: "Роллы и сеты, которые собираем вручную — из свежей рыбы и хорошего риса.",
    images: [{ url: "/images/nami-hero.png", width: 1376, height: 896, alt: "Суши и роллы NAMI" }],
  },
  icons: { icon: "/icon.svg" },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f1e9" },
    { media: "(prefers-color-scheme: dark)", color: "#182c27" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          {children}
          <Toaster position="top-right" richColors />
        </ThemeProvider>
      </body>
    </html>
  )
}
