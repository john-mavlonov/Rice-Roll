"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Clock3, Heart, Home, Menu, ShoppingBag, UtensilsCrossed } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useCart } from "@/components/shop/cart-context"

const navItems = [
  { label: "Главная", href: "/", icon: Home },
  { label: "Меню", href: "/catalog", icon: UtensilsCrossed },
  { label: "Избранное", href: "/favorites", icon: Heart },
]

export function MobileNav() {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const { itemCount, openCart } = useCart()

  return (
    <>
      <nav aria-label="Нижняя навигация" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(24,59,50,0.06)] backdrop-blur-xl md:hidden">
        <ul className="mx-auto flex max-w-lg items-center justify-around gap-1">
          {navItems.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href))
            const Icon = item.icon
            return (
              <li key={item.href} className="flex-1">
                <Link href={item.href} aria-current={active ? "page" : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] transition-colors ${active ? "text-store-primary" : "text-muted-foreground hover:text-foreground"}`}>
                  <Icon aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            )
          })}
          <li className="flex-1">
            <Button variant="ghost" className="relative flex h-12 w-full flex-col gap-1 rounded-xl px-1 text-[10px] text-muted-foreground" onClick={openCart} aria-label={`Корзина, ${itemCount} товаров`}>
              <ShoppingBag aria-hidden="true" />
              <span>Корзина</span>
              {itemCount > 0 && <span className="absolute right-3 top-1 flex size-4 items-center justify-center rounded-full bg-store-accent text-[9px] text-white">{itemCount}</span>}
            </Button>
          </li>
          <li className="flex-1">
            <Button variant="ghost" className="flex h-12 w-full flex-col gap-1 rounded-xl px-1 text-[10px] text-muted-foreground" onClick={() => setMoreOpen(true)} aria-label="Открыть дополнительное меню">
              <Menu aria-hidden="true" />
              <span>Ещё</span>
            </Button>
          </li>
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">Ещё от NAMI</SheetTitle>
            <SheetDescription>Всё важное — рядом.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-2 px-4 pb-2">
            <Link href="/history" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-2xl bg-secondary/70 p-4 text-sm font-medium"><Clock3 aria-hidden="true" />История заказов</Link>
            <Link href="/catalog" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-2xl bg-secondary/70 p-4 text-sm font-medium"><UtensilsCrossed aria-hidden="true" />Полное меню</Link>
            <Link href="/admin" onClick={() => setMoreOpen(false)} className="rounded-2xl px-4 py-3 text-xs text-muted-foreground">Вход для администратора</Link>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
