// Компонент интерактивный: работает в браузере
"use client"

// Ссылки между страницами
import Link from "next/link"
// Оптимизированные изображения
import Image from "next/image"
// Иконки: сердце, поиск, сумка
import { Heart, Search, ShoppingBag } from "lucide-react"
// Кнопка
import { Button } from "@/components/ui/button"
import { isExternalWebHref, isInternalStoreHref, type StoreNavigationLink } from "@/lib/navigation-links"
// Поле ввода
import { Input } from "@/components/ui/input"
// Переключатель темы
import { ThemeToggle } from "@/components/shop/theme-toggle"
// Корзина
import { useCart } from "@/components/shop/cart-context"
// Тип настроек магазина
import type { PublicStoreSettings } from "@/lib/storefront"

// Шапка сайта: логотип, меню, поиск, избранное, тема и корзина
export function SiteHeader({ settings, links }: { settings: PublicStoreSettings; links: StoreNavigationLink[] }) {
  const { itemCount, openCart } = useCart()

  return (
    // sticky: шапка остаётся наверху при прокрутке; blur размывает фон под ней
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:h-20 lg:px-10">
        {/* Логотип и название ведут на главную */}
        <Link href="/" className="group flex min-w-0 items-center gap-2.5" aria-label={`${settings.name} — на главную`}>
          {settings.logoUrl ? (
            <Image src={settings.logoUrl} alt="" width={42} height={42} className="size-10 rounded-full object-cover" />
          ) : null}
          <span className="flex min-w-0 flex-col leading-none">
            <span className="font-display truncate text-[23px] font-semibold tracking-[0.13em]">{settings.name}</span>
            {settings.brandSubtitle && <span className="mt-1.5 truncate text-[8px] font-medium tracking-[0.16em] text-muted-foreground sm:text-[9px] sm:tracking-[0.24em]">{settings.brandSubtitle}</span>}
          </span>
        </Link>

        {/* Настраиваемая текстовая навигация для планшетов и компьютеров */}
        {links.length > 0 && <nav className="hidden min-w-0 flex-1 items-center gap-4 overflow-x-auto text-xs font-medium md:flex lg:gap-7 lg:text-[13px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Основная навигация">
          {links.map((link) => {
            const className = "nav-link shrink-0 whitespace-nowrap transition-colors hover:text-store-link-hover active:text-store-link-hover focus:text-store-link-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-link-hover"
            if (isInternalStoreHref(link.href)) return <Link key={link.id} className={className} href={link.href}>{link.label}</Link>
            const opensNewTab = isExternalWebHref(link.href)
            return <a key={link.id} className={className} href={link.href} target={opensNewTab ? "_blank" : undefined} rel={opensNewTab ? "noopener noreferrer" : undefined}>{link.label}</a>
          })}
        </nav>}

        {/* Поиск по меню: отправляет запрос в каталог через параметр q */}
        <form action="/catalog" role="search" className="ml-auto hidden w-full max-w-[250px] items-center lg:flex">
          <label htmlFor="header-search" className="sr-only">Поиск по меню</label>
          <div className="relative w-full">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input id="header-search" name="q" type="search" placeholder="Найти блюдо" className="h-10 rounded-full border-border/70 bg-card pl-10 focus-visible:border-ring" />
          </div>
        </form>

        {/* Правая часть: избранное, тема, корзина */}
        <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-4">
          <Link href="/favorites" className="hidden sm:block" aria-label="Избранное">
            <Button variant="ghost" size="icon" aria-label="Избранное"><Heart aria-hidden="true" /></Button>
          </Link>
          {settings.themeToggleEnabled && <ThemeToggle />}
          {/* Кнопка корзины со значком количества */}
          <Button type="button" variant="ghost" size="icon" className="relative" aria-label={`Открыть корзину, ${itemCount} товаров`} onClick={openCart}>
            <ShoppingBag aria-hidden="true" />
            {itemCount > 0 && <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-store-accent px-1 text-[9px] font-semibold leading-4 text-accent-foreground">{itemCount}</span>}
          </Button>
        </div>
      </div>
    </header>
  )
}
