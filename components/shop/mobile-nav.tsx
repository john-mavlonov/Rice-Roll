// Компонент интерактивный: работает в браузере
"use client"

// Хук состояния
import { useState } from "react"
// Ссылки между страницами
import Link from "next/link"
// Хук с текущим путём страницы
import { usePathname } from "next/navigation"
// Иконки пунктов нижнего меню
import { Clock3, Heart, Home, Menu, ShoppingBag, UtensilsCrossed } from "lucide-react"
import { isExternalWebHref, isInternalStoreHref, type StoreNavigationLink } from "@/lib/navigation-links"
// Кнопка
import { Button } from "@/components/ui/button"
// Выдвижная панель «Ещё»
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
// Корзина: количество и открытие панели
import { useCart } from "@/components/shop/cart-context"

// Основные пункты нижней навигации
const navItems = [
  { label: "Главная", href: "/", icon: Home },
  { label: "Меню", href: "/catalog", icon: UtensilsCrossed },
  { label: "Избранное", href: "/favorites", icon: Heart },
]

// Нижняя навигация для телефонов (скрыта на md и выше)
export function MobileNav({ storeName, links }: { storeName: string; links: StoreNavigationLink[] }) {
  const pathname = usePathname()
  // Открыта ли панель «Ещё»
  const [moreOpen, setMoreOpen] = useState(false)
  const { itemCount, openCart } = useCart()

  return (
    <>
      {/* Панель, закреплённая внизу экрана; учитывает «чёлку» iPhone через safe-area */}
      <nav aria-label="Нижняя навигация" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_color-mix(in_oklch,var(--store-primary)_6%,transparent)] backdrop-blur-xl md:hidden">
        <ul className="mx-auto flex max-w-lg items-center justify-around gap-1">
          {navItems.map((item) => {
            // Пункт активен на точном совпадении; для остальных — по началу пути
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href))
            const Icon = item.icon
            return (
              <li key={item.href} className="flex-1">
                <Link href={item.href} aria-current={active ? "page" : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] transition-colors ${active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  <Icon aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            )
          })}
          {/* Кнопка корзины со значком количества */}
          <li className="flex-1">
            <Button variant="ghost" className="relative flex h-12 w-full flex-col gap-1 rounded-xl px-1 text-[10px] text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent" onClick={openCart} aria-label={`Корзина, ${itemCount} товаров`}>
              <ShoppingBag aria-hidden="true" />
              <span>Корзина</span>
              {itemCount > 0 && <span className="absolute right-3 top-1 flex size-4 items-center justify-center rounded-full bg-store-accent text-[9px] text-accent-foreground">{itemCount}</span>}
            </Button>
          </li>
          {/* Кнопка «Ещё» открывает дополнительное меню */}
          <li className="flex-1">
            <Button variant="ghost" className="flex h-12 w-full flex-col gap-1 rounded-xl px-1 text-[10px] text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent" onClick={() => setMoreOpen(true)} aria-label="Открыть дополнительное меню">
              <Menu aria-hidden="true" />
              <span>Ещё</span>
            </Button>
          </li>
        </ul>
      </nav>

      {/* Панель «Ещё», выезжающая снизу */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">Ещё от {storeName}</SheetTitle>
            <SheetDescription>Всё важное — рядом.</SheetDescription>
          </SheetHeader>
          <div className="grid max-h-[65dvh] gap-2 overflow-y-auto overscroll-contain px-4 pb-2">
            {/* При переходе закрываем панель */}
            <Link href="/history" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-sm font-medium text-secondary-foreground"><Clock3 aria-hidden="true" />История заказов</Link>
            {links.map((link) => {
              const className = "flex min-h-12 items-center rounded-2xl bg-secondary p-4 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              const closeMenu = () => setMoreOpen(false)
              if (isInternalStoreHref(link.href)) return <Link key={link.id} href={link.href} onClick={closeMenu} className={className}>{link.label}</Link>
              const opensNewTab = isExternalWebHref(link.href)
              return <a key={link.id} href={link.href} onClick={closeMenu} target={opensNewTab ? "_blank" : undefined} rel={opensNewTab ? "noopener noreferrer" : undefined} className={className}>{link.label}</a>
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
