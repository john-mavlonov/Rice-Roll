// Компонент интерактивный: работает в браузере
"use client"

// Оптимизированные изображения (импорт сохранён из исходного файла)
import Image from "next/image"
// Ссылки между страницами
import Link from "next/link"
// SWR: запрос данных с кэшем
import useSWR from "swr"
// Недавно просмотренные
import { useRecentlyViewed } from "@/components/shop/recently-viewed-context"
// Карточка товара
import { ProductCard } from "@/components/shop/product-card"
// Тип товара витрины
import type { ProductCardData } from "@/lib/storefront"

// Ответ сервера: готова ли база и список товаров
type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }

// Загрузка товаров по адресу запроса
async function fetchProducts(url: string): Promise<ProductResponse> {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<ProductResponse>
}

// Полка «Вы недавно смотрели»; excludeId скрывает товар, на странице которого мы находимся
export function RecentlyViewedShelf({ excludeId }: { excludeId?: string }) {
  const { ids, hydrated } = useRecentlyViewed()
  // Берём до шести последних товаров, кроме текущего
  const recentIds = ids.filter((id) => id !== excludeId).slice(0, 6)
  // Запрашиваем данные только когда есть что показывать
  const key = hydrated && recentIds.length ? `/api/products?ids=${encodeURIComponent(recentIds.join(","))}` : null
  const { data } = useSWR(key, fetchProducts, { revalidateOnFocus: false })

  // Нечего показывать — не рисуем ничего
  if (!hydrated || !data?.databaseReady || data.products.length === 0) return null

  return (
    <section className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10" aria-labelledby="recently-viewed-title">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">ВОЗВРАЩАЕМСЯ КО ВКУСАМ</p>
          <h2 id="recently-viewed-title" className="font-display mt-2 text-3xl">Вы недавно смотрели</h2>
        </div>
        {/* Ссылка на всё меню видна только на экранах шире телефона */}
        <Link href="/catalog" className="hidden text-xs font-semibold text-foreground underline-offset-4 hover:underline sm:block">Всё меню</Link>
      </div>
      {/* Сетка карточек: число колонок растёт с шириной экрана */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {data.products.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  )
}
