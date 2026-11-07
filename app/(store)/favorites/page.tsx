// Тип метаданных страницы
import type { Metadata } from "next"
// Список избранных блюд (клиентский компонент, данные берутся из браузера)
import { FavoriteProducts } from "@/components/shop/favorite-products"

// Заголовок вкладки браузера
export const metadata: Metadata = { title: "Избранное" }

// Страница «Избранное»
export default function FavoritesPage() {
  return (
    // Общий контейнер страницы
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
      {/* Заголовок страницы */}
      <header className="mb-8 max-w-2xl rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-7"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">СОХРАНЁННОЕ</p><h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">Избранное</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Блюда, к которым хочется вернуться.</p></header>
      {/* Сам список избранного */}
      <FavoriteProducts />
    </div>
  )
}
