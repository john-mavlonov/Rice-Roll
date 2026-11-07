// Компонент работает в браузере: провайдеры держат состояние на стороне пользователя
"use client"

// Тип содержимого
import type { ReactNode } from "react"
// Провайдер корзины
import { CartProvider } from "@/components/shop/cart-context"
// Провайдер избранного
import { FavoritesProvider } from "@/components/shop/favorites-context"
// Провайдер недавно просмотренных
import { RecentlyViewedProvider } from "@/components/shop/recently-viewed-context"
// Боковая панель корзины
import { CartDrawer } from "@/components/shop/cart-drawer"

// Обёртка витрины: подключает все провайдеры и панель корзины
export function ShopProviders({ children }: { children: ReactNode }) {
  return (
    // Провайдеры вложены друг в друга: любой компонент внутри видит корзину, избранное и историю просмотров
    <CartProvider>
      <FavoritesProvider>
        <RecentlyViewedProvider>
          {children}
          {/* Панель корзины одна на весь сайт и наследует палитру корневой темы */}
          <CartDrawer />
        </RecentlyViewedProvider>
      </FavoritesProvider>
    </CartProvider>
  )
}
