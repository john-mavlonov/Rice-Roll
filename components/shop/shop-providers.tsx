"use client"

import type { CSSProperties, ReactNode } from "react"
import { CartProvider } from "@/components/shop/cart-context"
import { FavoritesProvider } from "@/components/shop/favorites-context"
import { RecentlyViewedProvider } from "@/components/shop/recently-viewed-context"
import { CartDrawer } from "@/components/shop/cart-drawer"

export function ShopProviders({ children, brandStyle }: { children: ReactNode; brandStyle: CSSProperties }) {
  return (
    <CartProvider>
      <FavoritesProvider>
        <RecentlyViewedProvider>
          {children}
          <CartDrawer brandStyle={brandStyle} />
        </RecentlyViewedProvider>
      </FavoritesProvider>
    </CartProvider>
  )
}
