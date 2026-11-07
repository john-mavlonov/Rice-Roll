// Компонент интерактивный: работает в браузере
"use client"

// Оптимизированные изображения
import Image from "next/image"
// Ссылки между страницами
import Link from "next/link"
// Иконки: сердце, плюс, искры
import { Heart, Plus, Sparkles } from "lucide-react"
// Значок-метка
import { Badge } from "@/components/ui/badge"
// Кнопка
import { Button } from "@/components/ui/button"
// Корзина
import { useCart } from "@/components/shop/cart-context"
// Избранное
import { useFavorites } from "@/components/shop/favorites-context"
// Форматирование цены
import { formatPrice } from "@/lib/format"
// Тип товара витрины
import type { ProductCardData } from "@/lib/storefront"

// Карточка товара в каталоге: фото, метки, цена и кнопка «В корзину»
export function ProductCard({ product }: { product: ProductCardData }) {
  const { addItem } = useCart()
  const { ids, toggle } = useFavorites()
  // Находится ли товар в избранном
  const isFavorite = ids.includes(product.id)
  // Процент скидки считаем по текущей и старой цене; без старой цены скидки нет
  const discount = product.oldPrice
    ? Math.round((1 - Number(product.price) / Number(product.oldPrice)) * 100)
    : 0

  return (
    // group нужен для эффектов при наведении на всю карточку
    <article className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg sm:rounded-[1.75rem]">
      <div className="relative aspect-square overflow-hidden bg-muted">
        {/* Фото — ссылка на страницу товара */}
        <Link href={`/product/${product.slug}`} className="absolute inset-0" aria-label={`Подробнее: ${product.name}`}>
          <Image
            src={product.imageUrl}
            alt={product.imageAlt}
            fill
            sizes="(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 23vw"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.045]"
          />
        </Link>
        {/* Метки и кнопка избранного поверх фото; сам слой не перехватывает клики, кроме кнопки */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap content-start gap-1.5">
            {product.isNew && <Badge variant="outline" className="h-auto min-h-5 max-w-full whitespace-normal break-words rounded-full border-border/60 bg-background/90 py-1 text-[10px] leading-tight text-foreground">Новинка</Badge>}
            {product.isPopular && <Badge variant="outline" className="h-auto min-h-5 max-w-full whitespace-normal break-words rounded-full border-background/60 bg-background/85 py-1 text-[10px] leading-tight text-foreground">Выбирают часто</Badge>}
            {/* Метка скидки только когда она больше нуля */}
            {discount > 0 && <Badge className="h-auto min-h-5 max-w-full whitespace-normal break-words rounded-full bg-store-accent py-1 text-[10px] leading-tight text-accent-foreground">−{discount}%</Badge>}
          </div>
          {/* Кнопка-сердце: добавить или убрать из избранного */}
          <button
            type="button"
            aria-label={isFavorite ? `Убрать ${product.name} из избранного` : `Добавить ${product.name} в избранное`}
            aria-pressed={isFavorite}
            onClick={() => toggle(product.id)}
            className="pointer-events-auto relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm backdrop-blur transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* Сердце закрашивается, если товар в избранном */}
            <Heart aria-hidden="true" className={isFavorite ? "fill-store-accent text-foreground" : ""} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {/* Название категории */}
        <p className="line-clamp-1 break-words text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{product.categoryName}</p>
        {/* Название товара — тоже ссылка */}
        <Link href={`/product/${product.slug}`} className="mt-2 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <h3 className="font-display break-words text-balance text-xl font-medium leading-tight sm:text-[22px]">{product.name}</h3>
        </Link>
        {/* Короткое описание не длиннее двух строк */}
        <p className="mt-2 min-h-10 break-words text-xs leading-5 text-muted-foreground line-clamp-2 sm:text-sm">{product.shortDescription}</p>
        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="font-sans text-base font-bold tabular-nums">{formatPrice(product.price)}</p>
              {/* Старая цена зачёркнута; показываем только если она выше текущей */}
              {product.oldPrice && Number(product.oldPrice) > Number(product.price) && <p className="mt-0.5 text-xs text-muted-foreground line-through">{formatPrice(product.oldPrice)}</p>}
              {/* Вес и количество штук через « · » */}
              <p className="mt-1 text-[10px] text-muted-foreground">{product.weightGrams ? `${product.weightGrams} г` : ""}{product.weightGrams && product.pieces ? " · " : ""}{product.pieces ? `${product.pieces} шт.` : ""}</p>
            </div>
          </div>
          {/* Кнопка покупки; для недоступного товара — плашка «Нет в наличии» */}
          {product.status === "ACTIVE" ? (
            <Button type="button" size="sm" className="mt-4 h-10 w-full rounded-2xl bg-store-accent text-xs font-semibold text-accent-foreground hover:bg-store-accent/90 sm:text-sm" aria-label={`Добавить ${product.name} в корзину`} onClick={() => addItem(product)}>
              <Plus data-icon="inline-start" aria-hidden="true" />В корзину
            </Button>
          ) : (
            <span className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-secondary px-3 py-2 text-xs text-secondary-foreground"><Sparkles aria-hidden="true" />Нет в наличии</span>
          )}
        </div>
      </div>
    </article>
  )
}
