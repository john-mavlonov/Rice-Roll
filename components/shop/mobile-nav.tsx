// Компонент интерактивный: работает в браузере
"use client"

// Хук состояния
import { useState, type CSSProperties } from "react"
// Ссылки между страницами
import Link from "next/link"
// Хук с текущим путём страницы
import { usePathname } from "next/navigation"
// Иконки пунктов нижнего меню
import { Clock3, Heart, Home, Menu, ShoppingBag, UtensilsCrossed } from "lucide-react"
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
export function MobileNav({ storeName, brandStyle }: { storeName: string; brandStyle: CSSProperties }) {
  const pathname = usePathname()
  // Открыта ли панель «Ещё»
  const [moreOpen, setMoreOpen] = useState(false)
  const { itemCount, openCart } = useCart()

  return (
    <>
      {/* Панель, закреплённая внизу экрана; учитывает «чёлку» iPhone через safe-area */}
      <nav aria-label="Нижняя навигация" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-card/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_color-mix(in_oklch,var(--foreground)_10%,transparent)] backdrop-blur-xl md:hidden">
        <ul className="mx-auto flex max-w-lg items-center justify-around gap-1">
          {navItems.map((item) => {
            // Пункт активен на точном совпадении; для остальных — по началу пути
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href))
            const Icon = item.icon
            return (
              <li key={item.href} className="flex-1">
                <Link href={item.href} aria-current={active ? "page" : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[10px] transition-colors ${active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  <span className={`flex size-8 items-center justify-center rounded-xl ${active ? "bg-primary text-primary-foreground" : ""}`}><Icon aria-hidden="true" /></span>
                  <span>{item.label}</span>
                </Link>
              </li>
            )
          })}
          {/* Кнопка корзины со значком количества */}
          <li className="flex-1">
            <Button variant="ghost" className="relative flex h-12 w-full flex-col gap-1 rounded-xl px-1 text-[10px] text-muted-foreground" onClick={openCart} aria-label={`Корзина, ${itemCount} товаров`}>
              <ShoppingBag aria-hidden="true" />
              <span>Корзина</span>
              {itemCount > 0 && <span className="absolute right-3 top-1 flex size-4 items-center justify-center rounded-full bg-store-accent text-[9px] text-accent-foreground">{itemCount}</span>}
            </Button>
          </li>
          {/* Кнопка «Ещё» открывает дополнительное меню */}
          <li className="flex-1">
            <Button variant="ghost" className="flex h-12 w-full flex-col gap-1 rounded-xl px-1 text-[10px] text-muted-foreground" onClick={() => setMoreOpen(true)} aria-label="Открыть дополнительное меню">
              <Menu aria-hidden="true" />
              <span>Ещё</span>
            </Button>
          </li>
        </ul>
      </nav>

      {/* Панель «Ещё», выезжающая снизу */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" style={brandStyle} className="storefront-overlay rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">Ещё от {storeName}</SheetTitle>
            <SheetDescription>Всё важное — рядом.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-2 px-4 pb-2">
            {/* При переходе закрываем панель */}
            <Link href="/history" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-sm font-medium text-secondary-foreground"><Clock3 aria-hidden="true" />История заказов</Link>
            <Link href="/catalog" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-sm font-medium text-secondary-foreground"><UtensilsCrossed aria-hidden="true" />Полное меню</Link>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
