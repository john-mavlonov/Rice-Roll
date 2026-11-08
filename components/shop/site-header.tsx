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
// Поле ввода
import { Input } from "@/components/ui/input"
// Переключатель темы
import { ThemeToggle } from "@/components/shop/theme-toggle"
// Корзина
import { useCart } from "@/components/shop/cart-context"
// Тип настроек магазина
import type { PublicStoreSettings } from "@/lib/storefront"

// Шапка сайта: логотип, меню, поиск, избранное, тема и корзина
export function SiteHeader({ settings }: { settings: PublicStoreSettings }) {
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

        {/* Основное меню только на компьютере (lg и выше) */}
        <nav className="ml-5 hidden items-center gap-7 text-[13px] font-medium lg:flex" aria-label="Основная навигация">
          <Link className="nav-link" href="/catalog">Меню</Link>
          <Link className="nav-link" href="/catalog?sort=popular">Любимое</Link>
          <Link className="nav-link" href="/history">Мои заказы</Link>
        </nav>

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
