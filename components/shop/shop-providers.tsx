"use client"

import type { ReactNode } from "react"
import { CartProvider } from "@/components/shop/cart-context"
import { FavoritesProvider } from "@/components/shop/favorites-context"
import { RecentlyViewedProvider } from "@/components/shop/recently-viewed-context"
import { CartDrawer } from "@/components/shop/cart-drawer"

export function ShopProviders({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <FavoritesProvider>
        <RecentlyViewedProvider>
          {children}
          <CartDrawer />
        </RecentlyViewedProvider>
      </FavoritesProvider>
    </CartProvider>
  )
}
