import Link from "next/link"
import { Plus, Search } from "lucide-react"
import { AdminFeedback } from "@/components/admin/admin-feedback"
import { ProductForm } from "@/components/admin/product-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { prisma } from "@/lib/db"
import { deleteProductAction } from "@/app/admin/actions"
import type { ProductCardData } from "@/lib/storefront"

export const dynamic = "force-dynamic"
type SearchParams = Promise<{ q?: string; error?: string; saved?: string; deleted?: string }>

export default async function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const query = params.q?.trim() ?? ""
  const [rows, categories] = await Promise.all([
    prisma.product.findMany({
      include: { category: { select: { id: true, name: true, slug: true } }, images: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      take: query ? 500 : 100,
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ])
  const searchTerm = query.toLocaleLowerCase("ru-RU")
  const filteredRows = query
    ? rows.filter((product) => `${product.name} ${product.ingredients ?? ""}`.toLocaleLowerCase("ru-RU").includes(searchTerm))
    : rows
  const products: ProductCardData[] = filteredRows.map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    description: product.description,
    ingredients: product.ingredients,
    weightGrams: product.weightGrams,
    pieces: product.pieces,
    price: product.price.toString(),
    oldPrice: product.oldPrice?.toString() ?? null,
    status: product.status,
    isNew: product.isNew,
    isPopular: product.isPopular,
    isPromotion: product.isPromotion,
    categoryId: product.categoryId,
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    images: product.images.map(({ id, url, alt, sortOrder }) => ({ id, url, alt, sortOrder })),
    imageUrl: product.images[0]?.url ?? "/images/signature-set.png",
    imageAlt: product.images[0]?.alt ?? product.name,
  }))

  return (
    <div>
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground">КАТАЛОГ</p><h1 className="font-display mt-2 text-4xl tracking-tight">Товары</h1><p className="mt-2 text-sm text-muted-foreground">Описание, состав, цены, изображения и метки меню.</p></div><a href="#new-product" className="inline-flex w-fit items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-medium text-primary-foreground"><Plus aria-hidden="true" />Новый товар</a></header>
      <AdminFeedback searchParams={params} />
      <section className="mb-7 rounded-3xl border border-border/70 bg-card p-5 sm:p-7" id="new-product"><details open><summary className="cursor-pointer list-none font-semibold">Добавить товар</summary>{categories.length ? <div className="mt-5"><ProductForm categories={categories} /></div> : <p className="mt-4 text-sm text-muted-foreground">Сначала создайте категорию в <Link href="/admin/categories" className="underline">разделе категорий</Link>.</p>}</details></section>
      <form action="/admin/products" className="mb-5 flex max-w-lg gap-2" role="search"><label htmlFor="product-search" className="sr-only">Поиск товаров</label><div className="relative flex-1"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input id="product-search" name="q" type="search" defaultValue={query} placeholder="Название или состав" className="h-11 rounded-full pl-10" /></div><Button type="submit" variant="outline" className="h-11 rounded-full">Найти</Button></form>
      <div className="mb-4 text-xs text-muted-foreground">Показано {products.length} товаров</div>
      <div className="space-y-3">
        {products.map((product) => (
          <article key={product.id} className="rounded-3xl border border-border/70 bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{product.name}</h2><Badge variant={product.status === "ACTIVE" ? "secondary" : "outline"}>{product.status === "ACTIVE" ? "В меню" : product.status === "OUT_OF_STOCK" ? "Нет в наличии" : "Скрыт"}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{product.categoryName} · {product.price} ₽{product.oldPrice ? ` · старая цена ${product.oldPrice} ₽` : ""}</p></div>
              <div className="flex flex-wrap gap-2"><Link href={`/product/${product.slug}`} target="_blank" className="rounded-full border border-border px-3 py-2 text-xs hover:bg-secondary hover:text-secondary-foreground">Открыть витрину</Link><form action={deleteProductAction}><input type="hidden" name="id" value={product.id} /><Button type="submit" variant="ghost" className="rounded-full text-xs text-destructive hover:text-destructive">Удалить</Button></form></div>
            </div>
            <details className="mt-3 border-t border-border/70 pt-3"><summary className="cursor-pointer text-xs font-medium text-muted-foreground">Редактировать товар</summary><div className="mt-5"><ProductForm product={product} categories={categories} /></div></details>
          </article>
        ))}
        {!products.length && <p className="rounded-3xl border border-dashed border-border px-6 py-14 text-center text-sm text-muted-foreground">Товары не найдены. Создайте первый товар выше.</p>}
      </div>
    </div>
  )
}
