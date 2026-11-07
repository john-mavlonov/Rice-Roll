// Компонент интерактивный: избранное хранится в браузере
"use client"

// SWR: запрос данных с кэшем
import useSWR from "swr"
// Иконки: сердце и загрузка
import { Heart, LoaderCircle } from "lucide-react"
// Блок-сообщение
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
// Сетка карточек товаров
import { ProductGrid } from "@/components/shop/product-grid"
// Список избранных id
import { useFavorites } from "@/components/shop/favorites-context"
// Тип товара витрины
import type { ProductCardData } from "@/lib/storefront"

// Ответ сервера: готова ли база и список товаров
type ProductResponse = { databaseReady: boolean; products: ProductCardData[] }
// Загрузчик товаров для SWR
const fetcher = async (url: string): Promise<ProductResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  return response.json() as Promise<ProductResponse>
}

// Список избранных блюд: id берутся из браузера, актуальные данные — с сервера
export function FavoriteProducts() {
  const { ids, hydrated } = useFavorites()
  // Запрашиваем товары только когда избранное загружено и не пусто
  const key = hydrated && ids.length ? `/api/products?ids=${encodeURIComponent(ids.join(","))}` : null
  const { data, isLoading } = useSWR<ProductResponse>(key, fetcher)

  // Пока идёт загрузка — индикатор
  if (!hydrated || (isLoading && ids.length > 0)) {
    return <div className="flex min-h-48 items-center justify-center text-muted-foreground"><LoaderCircle aria-label="Загружаем избранное" className="animate-spin" /></div>
  }

  // Избранное пусто — подсказка
  if (!ids.length) {
    return (
      <div className="rounded-[1.75rem] border border-border/70 bg-card px-6 py-16 text-center shadow-sm">
        <Heart className="mx-auto fill-store-accent text-foreground" aria-hidden="true" />
        <h2 className="font-display mt-4 text-2xl">Здесь пока тихо</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">Нажмите на сердечко у блюда, чтобы сохранить его для следующего заказа.</p>
      </div>
    )
  }

  // База недоступна — сообщаем, а не показываем пустоту
  if (data && !data.databaseReady) {
    return <Alert><AlertTitle>Каталог пока недоступен</AlertTitle><AlertDescription>Проверьте путь SQLite в DATABASE_URL и повторите загрузку страницы.</AlertDescription></Alert>
  }

  const products = data?.products ?? []
  // Показываем сетку или сообщение, что сохранённые блюда исчезли из меню
  return products.length
    ? <ProductGrid products={products} />
    : <div className="rounded-[1.6rem] border border-dashed border-border px-6 py-14 text-center"><h2 className="font-display text-2xl">Блюда изменились</h2><p className="mt-2 text-sm text-muted-foreground">Выбранные позиции больше не доступны в меню. Можно сохранить новые.</p></div>
}
