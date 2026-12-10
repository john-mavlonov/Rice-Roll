// Ссылки между страницами
import Image from "next/image"
import Link from "next/link"
// Иконки поиска, сортировки и удаления
import { FolderPlus, ListChecks, ListOrdered, Search, Trash2 } from "lucide-react"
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
import { Button, buttonVariants } from "@/components/ui/button"
// Поле ввода
import { Input } from "@/components/ui/input"
// Типы запросов и клиента базы данных
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db"
import { AdminListPagination } from "@/components/admin/admin-list-pagination"
// Серверное действие: удаление товара
import { deleteProductAction } from "@/app/admin/actions"
// Тип данных карточки товара
import type { ProductCardData } from "@/lib/storefront"
import { getAdminPath } from "@/lib/admin-path"

// Страница всегда строится заново
export const dynamic = "force-dynamic"
// Параметры адреса: поиск, сортировка, страница, размер страницы и сообщения
type SearchParams = Promise<{ q?: string; sort?: string; page?: string; perPage?: string; error?: string; saved?: string; deleted?: string }>
const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: "asc" } },
} satisfies Prisma.ProductInclude
const productSortOptions = [
  { value: "order", label: "По порядку показа", orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }] },
  { value: "created_desc", label: "По дате добавления: сначала новые", orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
  { value: "created_asc", label: "По дате добавления: сначала старые", orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  { value: "category_asc", label: "По категории (А → Я)", orderBy: [{ category: { name: "asc" } }, { sortOrder: "asc" }, { name: "asc" }] },
  { value: "category_desc", label: "По категории (Я → А)", orderBy: [{ category: { name: "desc" } }, { sortOrder: "asc" }, { name: "asc" }] },
  { value: "price_asc", label: "По цене: сначала дешевле", orderBy: [{ price: "asc" }, { name: "asc" }] },
  { value: "price_desc", label: "По цене: сначала дороже", orderBy: [{ price: "desc" }, { name: "asc" }] },
  { value: "status_asc", label: "По статусу: сначала в меню", orderBy: [{ status: "asc" }, { sortOrder: "asc" }, { name: "asc" }] },
  { value: "status_desc", label: "По статусу: сначала скрытые / нет в наличии", orderBy: [{ status: "desc" }, { sortOrder: "asc" }, { name: "asc" }] },
  { value: "name_asc", label: "По названию (А → Я)", orderBy: [{ name: "asc" }] },
] as const satisfies ReadonlyArray<{ value: string; label: string; orderBy: Prisma.ProductOrderByWithRelationInput[] }>
type AdminProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>

// Страница управления товарами
export default async function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  // Читаем параметры адреса
  const params = await searchParams
  const adminPath = await getAdminPath()
  // Поисковый запрос, сортировка и ограниченный выбор размера страницы
  const query = params.q?.trim().slice(0, 100) ?? ""
  const activeSort = productSortOptions.find((option) => option.value === params.sort) ?? productSortOptions[0]
  const sort = activeSort.value
  const productOrderBy = activeSort.orderBy
  const requestedPageSize = Number.parseInt(params.perPage ?? "20", 10)
  const pageSize = ([10, 20, 50, 100] as const).find((size) => size === requestedPageSize) ?? 20
  const requestedPage = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  const [categories, totalCatalogCount, pickup] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, _count: { select: { products: true } } } }),
    prisma.product.count(),
    prisma.deliverySettings.findUnique({ where: { id: "default" }, select: { pickupEnabled: true } }),
  ])

  let count = query ? 0 : totalCatalogCount
  let page = requestedPage
  let pageCount = 1
  let rows: AdminProductRow[] = []

  if (query) {
    // Отбираем совпадения по-русски без загрузки фотографий и полных карточек
    const candidates = await prisma.product.findMany({ orderBy: productOrderBy, select: { id: true, name: true, ingredients: true } })
    const searchTerm = query.toLocaleLowerCase("ru-RU")
    const matchingIds = candidates
      .filter((product) => `${product.name} ${product.ingredients ?? ""}`.toLocaleLowerCase("ru-RU").includes(searchTerm))
      .map((product) => product.id)
    count = matchingIds.length
    pageCount = Math.max(1, Math.ceil(count / pageSize))
    page = Math.min(requestedPage, pageCount)
    const pageIds = matchingIds.slice((page - 1) * pageSize, page * pageSize)
    rows = pageIds.length ? await prisma.product.findMany({ where: { id: { in: pageIds } }, include: productInclude, orderBy: productOrderBy }) : []
  } else {
    pageCount = Math.max(1, Math.ceil(count / pageSize))
    page = Math.min(requestedPage, pageCount)
    rows = await prisma.product.findMany({
      include: productInclude,
      orderBy: productOrderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    })
  }

  // Приводим данные текущей страницы к формату карточки (цены — строкой)
  const products: (ProductCardData & { excludeFromPickupDiscount: boolean })[] = rows.map((product) => ({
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
    excludeFromPickupDiscount: product.excludeFromPickupDiscount,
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
          <Link href={`${adminPath}/products/bulk`} className={buttonVariants({ variant: "outline", className: "rounded-full" })}><ListChecks data-icon="inline-start" aria-hidden="true" />Массовое редактирование</Link>
          <Button nativeButton={false} render={<Link href={`${adminPath}/products/order`} />} variant="outline" className="rounded-full"><ListOrdered data-icon="inline-start" aria-hidden="true" />Порядок показа</Button>
          <ProductTransferPanel productCount={totalCatalogCount} categories={categories.map(({ id, name, _count }) => ({ id, name, productCount: _count.products }))} />
          {categories.length ? (
            <AdminFormDialog mode="create" title="Новый товар" description="Добавьте блюдо в меню. Все поля можно изменить позже." triggerLabel="Добавить товар" headerPosition="relative">
              <ProductForm pickupEnabled={pickup?.pickupEnabled ?? true} categories={categories} />
            </AdminFormDialog>
          ) : (
            <Button nativeButton={false} render={<Link href={`${adminPath}/categories`} />} className="rounded-full"><FolderPlus data-icon="inline-start" aria-hidden="true" />Создать категорию</Button>
          )}
        </div>
      </header>
      {/* Сообщение «Сохранено» или ошибка */}
      <AdminFeedback searchParams={params} />
      {/* Форма поиска и сортировки товаров */}
      <form action={`${adminPath}/products`} className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center" role="search">
        <label htmlFor="product-search" className="sr-only">Поиск товаров</label>
        <input type="hidden" name="perPage" value={pageSize} />
        <div className="relative flex-1 sm:max-w-md">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input id="product-search" name="q" type="search" defaultValue={query} placeholder="Название или состав" className="h-11 rounded-full pl-10" />
        </div>
        <label htmlFor="product-sort" className="sr-only">Сортировка товаров</label>
        <select id="product-sort" name="sort" defaultValue={sort} className="h-11 rounded-full border border-input bg-background px-4 text-sm text-foreground">
          {productSortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <Button type="submit" variant="outline" className="h-11 rounded-full">Применить</Button>
      </form>
      <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
          <p className="text-sm font-medium">Каталог</p>
          <p className="text-xs text-muted-foreground">Позиций меню: {count}</p>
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
                  <ProductForm pickupEnabled={pickup?.pickupEnabled ?? true} product={product} categories={categories} />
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
      <AdminListPagination pathname={`${adminPath}/products`} page={page} pageCount={pageCount} pageSize={pageSize} totalItems={count} itemLabel="товаров" filters={{ q: query || undefined, sort: sort !== "order" ? sort : undefined }} />
    </div>
  )
}
