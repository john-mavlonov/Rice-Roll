"use client"

import useSWR from "swr"
import { Heart, LoaderCircle } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { ProductGrid } from "@/components/shop/product-grid"
import { useFavorites } from "@/components/shop/favorites-context"
import type { ProductCardData } from "@/lib/storefront"

type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }
const fetcher = async (url: string): Promise<ProductResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<ProductResponse>
}

export function FavoriteProducts() {
  const { ids, hydrated } = useFavorites()
  const key = hydrated && ids.length ? `/api/products?ids=${encodeURIComponent(ids.join(","))}` : null
  const { data, isLoading } = useSWR<ProductResponse>(key, fetcher)

  if (!hydrated || (isLoading && ids.length > 0)) {
    return <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle aria-label="Загружаем избранное" className="animate-spin" /></div>
  }

  if (!ids.length) {
    return (
      <div className="rounded-[1.6rem] border border-dashed border-border px-6 py-16 text-center">
        <Heart className="mx-auto fill-store-accent text-foreground" aria-hidden="true" />
        <h2 className="font-display mt-4 text-2xl">Здесь пока тихо</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">Нажмите на сердечко у блюда, чтобы сохранить его для следующего заказа.</p>
      </div>
    )
  }

  if (data && !data.databaseReady) {
    return <Alert><AlertTitle>Каталог пока недоступен</AlertTitle><AlertDescription>Проверьте путь SQLite в DATABASE_URL и повторите загрузку страницы.</AlertDescription></Alert>
  }

  const products = data?.products ?? []
  return products.length
    ? <ProductGrid products={products} />
    : <div className="rounded-[1.6rem] border border-dashed border-border px-6 py-14 text-center"><h2 className="font-display text-2xl">Блюда изменились</h2><p className="mt-2 text-sm text-muted-foreground">Выбранные позиции больше не доступны в меню. Можно сохранить новые.</p></div>
}
