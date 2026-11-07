// Компонент интерактивный: работает в браузере
"use client"

// Хуки React
import { useEffect, useState } from "react"
// Оптимизированные изображения
import Image from "next/image"
// Ссылки между страницами
import Link from "next/link"
// Иконки: назад, сердце, минус, плюс, сумка
import { ArrowLeft, Heart, Minus, Plus, ShoppingBag } from "lucide-react"
// Значок-метка
import { Badge } from "@/components/ui/badge"
// Кнопка
import { Button } from "@/components/ui/button"
// Корзина
import { useCart } from "@/components/shop/cart-context"
// Избранное
import { useFavorites } from "@/components/shop/favorites-context"
// Недавно просмотренные
import { useRecentlyViewed } from "@/components/shop/recently-viewed-context"
// Форматирование цены и перевод в копейки
import { formatPrice, toCents } from "@/lib/format"
// Тип товара витрины
import type { ProductCardData } from "@/lib/storefront"

// Подробная страница товара: галерея, описание, количество и кнопка покупки
export function ProductDetail({ product }: { product: ProductCardData }) {
  // Номер выбранной фотографии
  const [activeImage, setActiveImage] = useState(0)
  // Выбранное количество
  const [quantity, setQuantity] = useState(1)
  const { addItem } = useCart()
  const { ids, toggle } = useFavorites()
  const { recordViewed } = useRecentlyViewed()
  // Запоминаем просмотр товара при открытии страницы
  useEffect(() => recordViewed(product.id), [product.id, recordViewed])
  // Если у товара нет галереи — используем его главное фото
  const images = product.images.length ? product.images : [{ id: "primary", url: product.imageUrl, alt: product.imageAlt, sortOrder: 0 }]
  // Находится ли товар в избранном
  const favorite = ids.includes(product.id)
  // Процент скидки по старой цене
  const discount = product.oldPrice ? Math.round((1 - Number(product.price) / Number(product.oldPrice)) * 100) : 0

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-7 sm:px-6 sm:pt-10 lg:px-10 lg:pt-12">
      {/* Хлебные крошки: Меню / Категория / Название */}
      <nav aria-label="Хлебные крошки" className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/catalog" className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"><ArrowLeft aria-hidden="true" />Меню</Link>
        <span aria-hidden="true">/</span><Link href={`/catalog/${product.categorySlug}`} className="hover:text-foreground">{product.categoryName}</Link>
        <span aria-hidden="true">/</span><span className="truncate text-foreground">{product.name}</span>
      </nav>

      {/* Две колонки: слева фото, справа информация */}
      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
        <div>
          {/* Крупное фото; priority загружает его в первую очередь */}
          <div className="relative aspect-square overflow-hidden rounded-[1.75rem] bg-muted shadow-sm sm:rounded-[2rem]">
            <Image src={images[activeImage]?.url ?? product.imageUrl} alt={images[activeImage]?.alt ?? product.imageAlt} fill priority sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" />
            {discount > 0 && <Badge className="absolute left-4 top-4 rounded-full bg-store-accent text-accent-foreground">−{discount}%</Badge>}
          </div>
          {/* Миниатюры показываем, только если фото больше одного */}
          {images.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1" aria-label="Фотографии блюда">
              {images.map((image, index) => (
                <button key={image.id} type="button" aria-label={`Фото ${index + 1}`} aria-pressed={index === activeImage} onClick={() => setActiveImage(index)} className={`relative size-[76px] shrink-0 overflow-hidden rounded-2xl border-2 transition ${index === activeImage ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`}>
                  <Image src={image.url} alt={image.alt} fill sizes="76px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-[1.75rem] border border-border/70 bg-card p-5 shadow-sm sm:p-8 lg:p-10">
          {/* Название категории */}
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">{product.categoryName}</p>
          <div className="mt-3 flex items-start justify-between gap-4">
            {/* Главный заголовок страницы */}
            <h1 className="font-display text-4xl leading-[1.04] font-medium tracking-[-0.04em] sm:text-5xl">{product.name}</h1>
            {/* Кнопка избранного */}
            <button type="button" aria-label={favorite ? "Убрать из избранного" : "Добавить в избранное"} aria-pressed={favorite} onClick={() => toggle(product.id)} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Heart aria-hidden="true" className={favorite ? "fill-store-accent text-foreground" : ""} />
            </button>
          </div>
          {/* Описание */}
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">{product.description}</p>

          {/* Метки товара */}
          <div className="mt-6 flex flex-wrap gap-2">
            {product.isNew && <Badge variant="secondary" className="rounded-full">Новинка</Badge>}
            {product.isPopular && <Badge variant="outline" className="rounded-full">Выбирают часто</Badge>}
            {product.isPromotion && <Badge className="rounded-full bg-store-accent text-accent-foreground">Предложение</Badge>}
          </div>

          {/* Вес и количество штук, если указаны */}
          <dl className="mt-7 grid grid-cols-2 gap-3 border-y border-border/70 py-4 text-xs">
            {product.weightGrams && <div><dt className="text-muted-foreground">Вес</dt><dd className="mt-1 font-medium">{product.weightGrams} г</dd></div>}
            {product.pieces && <div><dt className="text-muted-foreground">Количество</dt><dd className="mt-1 font-medium">{product.pieces} шт.</dd></div>}
          </dl>
          {/* Состав */}
          {product.ingredients && <p className="mt-5 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-foreground">Состав: </span>{product.ingredients}</p>}

          {/* Блок покупки прижат к низу колонки */}
          <div className="mt-auto pt-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                {/* Старая цена зачёркнута, если она выше текущей */}
                {product.oldPrice && Number(product.oldPrice) > Number(product.price) && <p className="mb-1 text-sm text-muted-foreground line-through">{formatPrice(product.oldPrice)}</p>}
                <p className="font-sans text-3xl font-bold tabular-nums">{formatPrice(product.price)}</p>
              </div>
              {/* Выбор количества: от 1 до 50 */}
              <div className="flex items-center gap-1 rounded-full border border-border p-1">
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Уменьшить количество" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus aria-hidden="true" /></Button>
                <span className="min-w-7 text-center text-sm tabular-nums" aria-live="polite">{quantity}</span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Увеличить количество" onClick={() => setQuantity((value) => Math.min(50, value + 1))}><Plus aria-hidden="true" /></Button>
              </div>
            </div>
            {/* Кнопка покупки с суммой за выбранное количество */}
            <Button type="button" className="mt-5 h-12 w-full rounded-2xl bg-store-accent font-semibold text-accent-foreground hover:bg-store-accent/90" disabled={product.status !== "ACTIVE"} onClick={() => addItem(product, quantity)}>
              <ShoppingBag data-icon="inline-start" aria-hidden="true" />{product.status === "ACTIVE" ? "Добавить в корзину" : "Нет в наличии"}<span className="ml-auto tabular-nums">{formatPrice((toCents(product.price) * quantity) / 100)}</span>
            </Button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">Соберём после оформления и уточним время доставки</p>
          </div>
        </div>
      </div>
    </div>
  )
}
