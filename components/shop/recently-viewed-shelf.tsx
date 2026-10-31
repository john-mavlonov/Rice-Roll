"use client"

import Image from "next/image"
import Link from "next/link"
import useSWR from "swr"
import { useRecentlyViewed } from "@/components/shop/recently-viewed-context"
import { ProductCard } from "@/components/shop/product-card"
import type { ProductCardData } from "@/lib/storefront"

type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }

async function fetchProducts(url: string): Promise<ProductResponse> {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<ProductResponse>
}

export function RecentlyViewedShelf({ excludeId }: { excludeId?: string }) {
  const { ids, hydrated } = useRecentlyViewed()
  const recentIds = ids.filter((id) => id !== excludeId).slice(0, 6)
  const key = hydrated && recentIds.length ? `/api/products?ids=${encodeURIComponent(recentIds.join(","))}` : null
  const { data } = useSWR(key, fetchProducts, { revalidateOnFocus: false })

  if (!hydrated || !data?.databaseReady || data.products.length === 0) return null

  return (
    <section className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10" aria-labelledby="recently-viewed-title">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ВОЗВРАЩАЕМСЯ КО ВКУСАМ</p>
          <h2 id="recently-viewed-title" className="font-display mt-2 text-3xl">Вы недавно смотрели</h2>
        </div>
        <Link href="/catalog" className="hidden text-xs font-semibold text-foreground underline-offset-4 hover:underline sm:block">Всё меню</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {data.products.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  )
}
