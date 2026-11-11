// Ссылки между страницами
import Image from "next/image"
import Link from "next/link"
// Иконки поиска и удаления
import { FolderPlus, Search, Trash2 } from "lucide-react"
// Сообщения об успехе и ошибках
import { AdminFeedback } from "@/components/admin/admin-feedback"
// Диалог добавления и редактирования
import { AdminFormDialog } from "@/components/admin/admin-form-dialog"
import { ConfirmActionForm } from "@/components/admin/confirm-action-form"
// Форма создания и правки товара
import { ProductForm } from "@/components/admin/product-form"
import { ProductTransferPanel } from "@/components/admin/product-transfer-panel"
// Бейдж
import { Badge } from "@/components/ui/badge"
// Кнопка
import { Button } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Клиент базы данных
import { prisma } from "@/lib/db"
// Серверное действие: удаление товара
import { deleteProductAction } from "@/app/admin/actions"
// Тип данных карточки товара
import type { ProductCardData } from "@/lib/storefront"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Параметры адреса: поиск и сообщения
type SearchParams = Promise<{ q?: string; error?: string; saved?: string; deleted?: string }>

// Страница управления товарами
export default async function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  // Поисковый запрос
  const query = params.q?.trim() ?? ""
  // Параллельно загружаем товары (с категорией и фото) и список категорий
  const [rows, categories, transferProducts] = await Promise.all([
    prisma.product.findMany({
      include: { category: { select: { id: true, name: true, slug: true } }, images: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      // При поиске берём больше товаров, чтобы отфильтровать в приложении
      take: query ? 500 : 100,
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, categoryId: true } }),
  ])
  // Запрос в нижнем регистре для поиска без учёта регистра
  const searchTerm = query.toLocaleLowerCase("ru-RU")
  // Фильтруем по названию и составу
  const filteredRows = query
    ? rows.filter((product) => `${product.name} ${product.ingredients ?? ""}`.toLocaleLowerCase("ru-RU").includes(searchTerm))
    : rows
  // Приводим данные из базы к формату карточки (цены — строкой)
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
    // Первое фото или запасное изображение
    imageUrl: product.images[0]?.url ?? "/images/signature-set.png",
    imageAlt: product.images[0]?.alt ?? product.name,
  }))

  return (
    <div>
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">КАТАЛОГ</p>
          <h1 className="font-serif mt-2 text-4xl tracking-tight">Товары</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Карточки меню, фотографии, цены и доступность.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ProductTransferPanel products={transferProducts} categories={categories} />
          {categories.length ? (
            <AdminFormDialog mode="create" title="Новый товар" description="Добавьте блюдо в меню. Все поля можно изменить позже." triggerLabel="Добавить товар" headerPosition="relative">
              <ProductForm categories={categories} />
            </AdminFormDialog>
          ) : (
            <Button nativeButton={false} render={<Link href="/admin/categories" />} className="rounded-full"><FolderPlus data-icon="inline-start" aria-hidden="true" />Создать категорию</Button>
          )}
        </div>
      </header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      {/* Форма поиска товаров */}
      <form action="/admin/products" className="mb-5 flex max-w-lg gap-2" role="search"><label htmlFor="product-search" className="sr-only">Поиск товаров</label><div className="relative flex-1"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input id="product-search" name="q" type="search" defaultValue={query} placeholder="Название или состав" className="h-11 rounded-full pl-10" /></div><Button type="submit" variant="outline" className="h-11 rounded-full">Найти</Button></form>
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <p className="text-sm font-medium">Каталог</p>
          <p className="text-xs text-muted-foreground">Позиций меню: {products.length}</p>
        </div>
        <div className="divide-y divide-border/70">
          {products.map((product) => (
            <article key={product.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex min-w-0 items-center gap-4">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-muted">
                  <Image src={product.imageUrl} alt={product.imageAlt} fill sizes="64px" className="object-cover" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-medium">{product.name}</h2>
                    <Badge variant={product.status === "ACTIVE" ? "secondary" : "outline"}>{product.status === "ACTIVE" ? "В меню" : product.status === "OUT_OF_STOCK" ? "Нет в наличии" : "Скрыт"}</Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{product.categoryName} · {product.price} ₽{product.oldPrice ? ` · было ${product.oldPrice} ₽` : ""}</p>
                  {product.shortDescription ? <p className="mt-1 line-clamp-1 text-xs leading-relaxed text-muted-foreground">{product.shortDescription}</p> : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                <Link href={`/product/${product.slug}`} target="_blank" className="rounded-full px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground">Открыть</Link>
                <AdminFormDialog mode="edit" title={product.name} description="Обновите карточку блюда, состав, изображения или статус." triggerLabel="Редактировать">
                  <ProductForm product={product} categories={categories} />
                </AdminFormDialog>
                <ConfirmActionForm
                  action={deleteProductAction}
                  confirmation={{ title: `Удалить товар «${product.name}»?`, description: "Товар будет удалён из каталога. Это действие нельзя отменить.", confirmLabel: "Удалить" }}
                >
                  <input type="hidden" name="id" value={product.id} />
                  <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Удалить товар ${product.name}`} className="text-destructive hover:text-destructive">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </ConfirmActionForm>
              </div>
            </article>
          ))}
          {!products.length ? <p className="px-6 py-14 text-center text-sm text-muted-foreground">Товары не найдены. Используйте кнопку «Добавить товар».</p> : null}
        </div>
      </section>
    </div>
  )
}
