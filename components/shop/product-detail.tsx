"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Heart, Minus, Plus, ShoppingBag } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useCart } from "@/components/shop/cart-context"
import { useFavorites } from "@/components/shop/favorites-context"
import { useRecentlyViewed } from "@/components/shop/recently-viewed-context"
import { formatPrice, toCents } from "@/lib/format"
import type { ProductCardData } from "@/lib/storefront"

export function ProductDetail({ product }: { product: ProductCardData }) {
  const [activeImage, setActiveImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const { addItem } = useCart()
  const { ids, toggle } = useFavorites()
  const { recordViewed } = useRecentlyViewed()
  useEffect(() => recordViewed(product.id), [product.id, recordViewed])
  const images = product.images.length ? product.images : [{ id: "primary", url: product.imageUrl, alt: product.imageAlt, sortOrder: 0 }]
  const favorite = ids.includes(product.id)
  const discount = product.oldPrice ? Math.round((1 - Number(product.price) / Number(product.oldPrice)) * 100) : 0

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-7 sm:px-6 sm:pt-10 lg:px-10 lg:pt-12">
      <nav aria-label="Хлебные крошки" className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/catalog" className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"><ArrowLeft aria-hidden="true" />Меню</Link>
        <span aria-hidden="true">/</span><Link href={`/catalog/${product.categorySlug}`} className="hover:text-foreground">{product.categoryName}</Link>
        <span aria-hidden="true">/</span><span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
        <div>
          <div className="relative aspect-[1.08/0.92] overflow-hidden rounded-[1.8rem] bg-secondary">
            <Image src={images[activeImage]?.url ?? product.imageUrl} alt={images[activeImage]?.alt ?? product.imageAlt} fill priority sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" />
            {discount > 0 && <Badge className="absolute left-4 top-4 rounded-full bg-store-accent text-accent-foreground">−{discount}%</Badge>}
          </div>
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

        <div className="flex flex-col pt-1 lg:pt-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">{product.categoryName}</p>
          <div className="mt-3 flex items-start justify-between gap-4">
            <h1 className="font-display text-4xl leading-[1.04] font-medium tracking-[-0.04em] sm:text-5xl">{product.name}</h1>
            <button type="button" aria-label={favorite ? "Убрать из избранного" : "Добавить в избранное"} aria-pressed={favorite} onClick={() => toggle(product.id)} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Heart aria-hidden="true" className={favorite ? "fill-store-accent text-foreground" : ""} />
            </button>
          </div>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">{product.description}</p>

          <div className="mt-6 flex flex-wrap gap-2">
            {product.isNew && <Badge variant="secondary" className="rounded-full">Новинка</Badge>}
            {product.isPopular && <Badge variant="outline" className="rounded-full">Выбирают часто</Badge>}
            {product.isPromotion && <Badge className="rounded-full bg-store-accent text-accent-foreground">Предложение</Badge>}
          </div>

          <dl className="mt-7 grid grid-cols-2 gap-3 border-y border-border/70 py-4 text-xs">
            {product.weightGrams && <div><dt className="text-muted-foreground">Вес</dt><dd className="mt-1 font-medium">{product.weightGrams} г</dd></div>}
            {product.pieces && <div><dt className="text-muted-foreground">Количество</dt><dd className="mt-1 font-medium">{product.pieces} шт.</dd></div>}
          </dl>
          {product.ingredients && <p className="mt-5 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-foreground">Состав: </span>{product.ingredients}</p>}

          <div className="mt-auto pt-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                {product.oldPrice && Number(product.oldPrice) > Number(product.price) && <p className="mb-1 text-sm text-muted-foreground line-through">{formatPrice(product.oldPrice)}</p>}
                <p className="font-display text-3xl font-semibold tabular-nums">{formatPrice(product.price)}</p>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-border p-1">
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Уменьшить количество" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus aria-hidden="true" /></Button>
                <span className="min-w-7 text-center text-sm tabular-nums" aria-live="polite">{quantity}</span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Увеличить количество" onClick={() => setQuantity((value) => Math.min(50, value + 1))}><Plus aria-hidden="true" /></Button>
              </div>
            </div>
            <Button type="button" className="mt-5 h-12 w-full rounded-full" disabled={product.status !== "ACTIVE"} onClick={() => addItem(product, quantity)}>
              <ShoppingBag data-icon="inline-start" aria-hidden="true" />{product.status === "ACTIVE" ? "Добавить в корзину" : "Нет в наличии"}<span className="ml-auto tabular-nums">{formatPrice((toCents(product.price) * quantity) / 100)}</span>
            </Button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">Соберём после оформления и уточним время доставки</p>
          </div>
        </div>
      </div>
    </div>
  )
}
